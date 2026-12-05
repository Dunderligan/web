import { RoomStatus } from '#lib/pick-ban/types.ts';
import z from 'zod';
import { db } from '../db';
import { fullMatchWithContextSummaryQuery, matchContextFilter } from '../db/helpers';
import { hiddenMatchFilter } from '../db/hidden';
import type { User } from '../db/schema/auth';
import { paramsToObject } from '#lib/util.ts';

export const listRoomParamsSchema = z.object({
	seasonId: z.uuid().optional(),
	divisionId: z.uuid().optional(),
	status: z.array(z.enum(RoomStatus)).optional(),
	page: z.coerce.number().min(0).optional().default(0),
	pageSize: z.coerce.number().min(1).nullable().optional().default(10)
});

export type ListRoomParams = z.infer<typeof listRoomParamsSchema>;

export function parseListRoomParams(params: URLSearchParams): ListRoomParams {
	return listRoomParamsSchema.parse(paramsToObject(params, ['status']));
}

export async function listRooms(
	user: User | null,
	{ seasonId, divisionId, status, page, pageSize }: ListRoomParams
) {
	const rooms = await db.query.room.findMany({
		columns: {
			id: true,
			status: true
		},
		with: {
			match: fullMatchWithContextSummaryQuery
		},
		where: {
			match: {
				AND: [hiddenMatchFilter(user), matchContextFilter({ seasonId, divisionId })]
			},
			status: {
				in: status
			}
		},
		limit: pageSize ? pageSize + 1 : undefined,
		offset: pageSize ? page * pageSize : undefined
	});

	return {
		results: rooms.slice(0, pageSize ?? undefined),
		hasNextPage: pageSize ? rooms.length > pageSize : false
	};
}
