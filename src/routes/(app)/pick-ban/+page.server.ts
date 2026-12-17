import { RoomStatus } from '#lib/pick-ban/types.js';
import { listRooms } from '#lib/server/pick-ban/list.ts';

export const load = async ({ locals, depends }) => {
	depends('pick-ban:rooms');

	const { results: rooms } = await listRooms(locals.user, {
		page: 0,
		pageSize: null,
		status: [RoomStatus.OPEN, RoomStatus.IN_PROGRESS]
	});

	return {
		rooms
	};
};
