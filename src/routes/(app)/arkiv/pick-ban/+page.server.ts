import { RoomStatus } from '#lib/pick-ban/index.js';
import { parseListRoomParams, listRooms } from '#lib/server/pick-ban/list.ts';

export const load = async ({ locals, url }) => {
	const params = parseListRoomParams(url.searchParams);

	params.status ??= [RoomStatus.FINISHED, RoomStatus.CANCELLED];

	const { results: rooms, hasNextPage } = await listRooms(locals.user, params);

	return {
		rooms,
		hasNextPage,
		params
	};
};
