import { type RoomSnapshot } from '#lib/pick-ban/index.ts';
import { isClosed } from '#lib/pick-ban/util.ts';
import { db } from '../db';
import { roomStateQuery } from '../db/helpers';
import { hiddenMatchFilter } from '../db/hidden';
import type { User } from '../db/schema/auth';
import presence from './presence';
import roomEvents from './room-events';

/**
 * Loads the public room snapshot consumed by live queries.
 *
 * Returns `null` when the room has been deleted, which lets subscribers close
 * their streams instead of keeping stale state.
 *
 * User is passed to filter out hidden matches for non-admin users.
 * Passing undefined means no filtering which is used server-side when publishing rooms.
 */
export async function getRoomSnapshot(
	roomId: string,
	user?: User | null
): Promise<RoomSnapshot | null> {
	const matchFilter = user === undefined ? undefined : hiddenMatchFilter(user);

	const room = await db.query.room.findFirst({
		...roomStateQuery,
		where: {
			id: roomId,
			match: matchFilter
		}
	});

	if (!room) return null;

	const presenceState = await presence.list(roomId);

	return { ...room, presence: presenceState };
}

/**
 * Publishes a room snapshot to all subscribers.
 *
 * If the room has been closed or deleted, the event channel is closed and all subscribers disconnected.
 *
 * This should be called after each room and precense modification to ensure subscribers receive the latest state.
 */
export async function publishRoomState(roomId: string): Promise<void> {
	if (!roomEvents.hasSubscribers(roomId)) return;

	const snapshot = await getRoomSnapshot(roomId);
	if (snapshot) {
		roomEvents.publish(snapshot.id, snapshot);

		if (isClosed(snapshot.status)) {
			roomEvents.close(snapshot.id);
		}
	} else {
		roomEvents.close(roomId);
	}
}
