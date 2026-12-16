import type { MatchSlot } from '#lib/types.ts';
import type { RoomPresence, RoomPresenceMember } from '#lib/pick-ban/index.ts';
import type { RedisClient } from '../redis';

/** How long a heartbeat keeps a participant connected. */
export const PRESENCE_TTL_MS = 45 * 1000;

/** A signed-in roster member who may join a room's presence. */
export type PresenceParticipant = {
	userId: string;
	battletag: string;
	slot: MatchSlot;
	isCaptain: boolean;
};

/** Ephemeral presence and readiness for a single room. */
export interface PresenceStore {
	/**
	 * Registers or refreshes a participant. A participant that was not connected starts out not ready.
	 *
	 * Returns whether this caused a change to the room's observable presence, e.g. a new participant joined.
	 * The return value may be optimistic and return false positives, but never false negatives.
	 */
	heartbeat(roomId: string, participant: PresenceParticipant): Promise<boolean>;
	/**
	 * Removes a participant immediately, e.g. when they leave the room.
	 *
	 * Returns whether this caused a change. See heartbeat() for details.
	 * */
	leave(roomId: string, userId: string): Promise<boolean>;
	/**
	 * Records or withdraws a participant's readiness. The participant must already be connected.
	 *
	 * Returns whether this caused a change. See heartbeat() for details.
	 */
	setReady(roomId: string, userId: string, ready: boolean): Promise<boolean>;
	/**
	 * The participants that are currently connected, including their readiness
	 * The results are ordered by userId for stable serialization and comparison.
	 */
	list(roomId: string): Promise<RoomPresence>;
	/**  Discards all presence for a room. */
	clear(roomId: string): Promise<void>;
}

type InMemoryEntry = {
	participant: PresenceParticipant;
	expiresAt: number;
	ready: boolean;
};

/** Single-process fallback used when Redis is not configured. Only correct with one app instance. */
export class InMemoryPresenceStore implements PresenceStore {
	#rooms = new Map<string, Map<string, InMemoryEntry>>();
	#ttlMs: number;
	#now: () => number;

	constructor(ttlMs = PRESENCE_TTL_MS, now = Date.now) {
		this.#ttlMs = ttlMs;
		this.#now = now;
	}

	async heartbeat(roomId: string, participant: PresenceParticipant): Promise<boolean> {
		const room = this.#getRoom(roomId);
		const existing = room.get(participant.userId);
		const isNewConnection = !existing || existing.expiresAt <= this.#now();

		room.set(participant.userId, {
			participant,
			expiresAt: this.#now() + this.#ttlMs,
			ready: isNewConnection ? false : existing.ready
		});

		return isNewConnection;
	}

	async leave(roomId: string, userId: string): Promise<boolean> {
		const room = this.#rooms.get(roomId);
		if (!room) return false;
		return room.delete(userId);
	}

	async setReady(roomId: string, userId: string, ready: boolean): Promise<boolean> {
		const entry = this.#rooms.get(roomId)?.get(userId);
		if (!entry || entry.expiresAt <= this.#now()) return false;

		entry.ready = ready;
		return true;
	}

	async list(roomId: string): Promise<RoomPresence> {
		const room = this.#rooms.get(roomId);
		if (!room) return { members: [] };

		const now = this.#now();
		const members: RoomPresenceMember[] = [];

		for (const [userId, entry] of room) {
			if (entry.expiresAt <= now) {
				room.delete(userId);
				continue;
			}

			members.push({ ...entry.participant, ready: entry.ready });
		}

		if (room.size === 0) this.#rooms.delete(roomId);

		return normalizePresence({ members });
	}

	async clear(roomId: string): Promise<void> {
		this.#rooms.delete(roomId);
	}

	#getRoom(roomId: string): Map<string, InMemoryEntry> {
		let room = this.#rooms.get(roomId);
		if (!room) {
			room = new Map();
			this.#rooms.set(roomId, room);
		}
		return room;
	}
}

/** Redis-backed presence that survives across processes and app instances. */
export class RedisPresenceStore implements PresenceStore {
	#client: RedisClient;
	#ttlMs: number;
	#now: () => number;

	constructor(client: RedisClient, ttlMs = PRESENCE_TTL_MS, now = Date.now) {
		this.#client = client;
		this.#ttlMs = ttlMs;
		this.#now = now;
	}

	async heartbeat(roomId: string, participant: PresenceParticipant): Promise<boolean> {
		const presenceKey = this.#presenceKey(roomId);

		const previousScore = await this.#client.zScore(presenceKey, participant.userId);

		const now = this.#now();
		const isNewConnection = previousScore === null || previousScore <= now;

		await this.#client
			.multi()
			.hSet(this.#metaKey(roomId), participant.userId, JSON.stringify(participant))
			.zAdd(presenceKey, { score: now + this.#ttlMs, value: participant.userId })
			.exec();

		if (isNewConnection) {
			// make sure the pariticipant is marked as unready, even if they were previously ready but disconnected
			await this.#client.sRem(this.#readyKey(roomId), participant.userId);
		}

		return isNewConnection;
	}

	async leave(roomId: string, userId: string): Promise<boolean> {
		await this.#client
			.multi()
			.zRem(this.#presenceKey(roomId), userId)
			.hDel(this.#metaKey(roomId), userId)
			.sRem(this.#readyKey(roomId), userId)
			.exec();

		return true;
	}

	async setReady(roomId: string, userId: string, ready: boolean): Promise<boolean> {
		const score = await this.#client.zScore(this.#presenceKey(roomId), userId);
		if (score === null || score <= this.#now()) return false;

		if (ready) {
			await this.#client.sAdd(this.#readyKey(roomId), userId);
		} else {
			await this.#client.sRem(this.#readyKey(roomId), userId);
		}

		return true;
	}

	async list(roomId: string): Promise<RoomPresence> {
		const presenceKey = this.#presenceKey(roomId);
		const now = this.#now();

		const entries = await this.#client.zRangeWithScores(presenceKey, 0, -1);
		const expired = entries.filter((entry) => entry.score <= now).map((entry) => entry.value);

		if (expired.length > 0) {
			await this.#client
				.multi()
				.zRem(presenceKey, expired)
				.hDel(this.#metaKey(roomId), expired)
				.sRem(this.#readyKey(roomId), expired)
				.exec();
		}

		const connected = entries.filter((entry) => entry.score > now).map((entry) => entry.value);
		if (connected.length === 0) return { members: [] };

		const [meta, ready] = await Promise.all([
			this.#client.hGetAll(this.#metaKey(roomId)),
			this.#client.sMembers(this.#readyKey(roomId))
		]);

		const readyIds = new Set(ready);
		const members: RoomPresenceMember[] = [];

		for (const userId of connected) {
			const raw = meta[userId];
			if (!raw) continue;

			members.push({ ...(JSON.parse(raw) as PresenceParticipant), ready: readyIds.has(userId) });
		}

		return normalizePresence({ members });
	}

	async clear(roomId: string): Promise<void> {
		await this.#client.del([
			this.#presenceKey(roomId),
			this.#metaKey(roomId),
			this.#readyKey(roomId)
		]);
	}

	#presenceKey(roomId: string): string {
		return `pick-ban:presence:${roomId}`;
	}

	#metaKey(roomId: string): string {
		return `pick-ban:presence-meta:${roomId}`;
	}

	#readyKey(roomId: string): string {
		return `pick-ban:ready:${roomId}`;
	}
}

function comparePresenceMembers(a: RoomPresenceMember, b: RoomPresenceMember): number {
	return a.userId.localeCompare(b.userId);
}

function normalizePresence(presence: RoomPresence): RoomPresence {
	return {
		members: [...presence.members].sort(comparePresenceMembers)
	};
}
