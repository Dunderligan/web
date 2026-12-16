import { fallbackDecision, RoomStatus } from '#lib/pick-ban/index.ts';
import { MatchState } from '#lib/types.ts';
import { db } from '../db';
import { fullMatchWithContextSummaryQuery } from '../db/helpers';
import pickBanService from '.';
import { publishRoomState } from './room-snapshot';
import roomEvents from './room-events';
import presence from './presence';

class PickBanSweeper {
	#sweepIntervalMillis: number = 5 * 1000; // 5 seconds

	#leadTimeMillis: number = 15 * 60 * 1000; // 15 minutes
	#inactiveTimeoutMillis: number = 60 * 60 * 1000; // 60 minutes

	async run() {
		const jobs = [
			{ name: 'autoCreateRooms', fn: () => this.#autoCreateRooms() },
			{ name: 'autoDeleteInactiveRooms', fn: () => this.#autoDeleteInactiveRooms() },
			{ name: 'applyDeadlineDecisions', fn: () => this.#applyDeadlineDecisions() },
			{ name: 'publishRooms', fn: () => this.#publishRooms() }
		];

		while (true) {
			for (const job of jobs) {
				try {
					await job.fn();
				} catch (error) {
					console.error(`Error in job ${job.name}:`, error);
				}
			}

			await new Promise((resolve) => setTimeout(resolve, this.#sweepIntervalMillis));
		}
	}

	async #autoCreateRooms() {
		const minStartTime = new Date();
		const maxStartTime = new Date(Date.now() + this.#leadTimeMillis);

		const matches = await db.query.match.findMany({
			...fullMatchWithContextSummaryQuery,
			where: {
				state: MatchState.SCHEDULED,
				rosterAId: {
					isNotNull: true
				},
				rosterBId: {
					isNotNull: true
				},
				scheduledAt: {
					gte: minStartTime,
					lte: maxStartTime
				},
				// exclude matches that already have a room
				NOT: {
					rooms: true
				}
			}
		});

		for (const match of matches) {
			const shouldCreateRoom = await pickBanService.shouldAutoCreateRoom(match);
			if (shouldCreateRoom) {
				await pickBanService.createRoom(match, null);
				console.log(`Auto-created room for match ${match.id} scheduled at ${match.scheduledAt}`);
			}
		}
	}

	async #autoDeleteInactiveRooms() {
		const cutoffTime = new Date(Date.now() - this.#inactiveTimeoutMillis);

		const roomsToDelete = await db.query.room.findMany({
			columns: {
				id: true
			},
			where: {
				status: RoomStatus.OPEN,
				createdById: {
					isNull: true // only delete auto-created rooms
				},
				match: {
					scheduledAt: {
						lte: cutoffTime
					}
				}
			}
		});

		for (const room of roomsToDelete) {
			try {
				await pickBanService.deleteRoom(room.id);
			} catch (error) {
				console.error(`Error deleting inactive room ${room.id}:`, error);
			}
		}
	}

	async #applyDeadlineDecisions() {
		const rooms = await db.query.room.findMany({
			columns: {
				id: true,
				version: true
			},
			where: {
				status: RoomStatus.IN_PROGRESS,
				nextDeadlineAt: {
					lte: new Date()
				}
			}
		});

		for (const room of rooms) {
			try {
				await this.#applyDeadlineDecision(room.id, room.version);
			} catch (error) {
				console.error(`Error applying deadline decision for room ${room.id}:`, error);
			}
		}
	}

	async #publishRooms() {
		const rooms = await db.query.room.findMany({
			columns: {
				id: true,
				version: true
			},
			where: {
				status: {
					in: [RoomStatus.OPEN, RoomStatus.IN_PROGRESS]
				}
			}
		});

		for (const room of rooms) {
			const last = roomEvents.latest(room.id);
			if (!last || last.version < room.version) {
				// room was updated but not published, do a full publish
				await publishRoomState(room.id);
				continue;
			}

			// check if presence has changed since last publish, which is not tied to room versioning
			const newPresence = await presence.list(room.id);

			if (JSON.stringify(last.presence) !== JSON.stringify(newPresence)) {
				// publish only a partial update, skipping the room state database query
				roomEvents.publish(room.id, { ...last, presence: newPresence });
			}
		}
	}

	async #applyDeadlineDecision(roomId: string, version: number) {
		await pickBanService.applyDecision(
			roomId,
			{ type: 'automatic' },
			({ catalog, config, state }) => {
				if (state.version !== version) {
					throw new Error(
						`Room ${roomId} has changed since the deadline was reached. Current version: ${state.version}, expected version: ${version}`
					);
				}

				const fallback = fallbackDecision({
					catalog,
					config,
					maps: state.maps
				});

				if (!fallback.ok) {
					throw new Error(
						`Failed to generate fallback decision for room ${roomId}: ${fallback.error}`
					);
				}

				return fallback;
			}
		);
	}
}

export default new PickBanSweeper();
