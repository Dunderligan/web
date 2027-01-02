import { db } from '#lib/server/db.ts';
import { matchCardQuery, isNull, matchContextFilter } from '#lib/server/db/helpers.ts';
import { hiddenMatchFilter } from '#lib/server/db/hidden.ts';
import { MatchState } from '#lib/types.ts';
import z from 'zod';
import { paramsToObject } from '#lib/util.ts';
import type { User } from './db/schema/auth';
import { enumList } from '#lib/schemas.ts';

export const matchListParamsSchema = z.object({
	rosterId: z.uuid().optional(),
	divisionId: z.uuid().optional(),
	seasonId: z.uuid().optional(),
	state: enumList(z.enum(MatchState))
		// remove duplicated states
		.transform((list) => [...new Set(list)])
		.optional(),
	isBracket: z.union([z.stringbool(), z.boolean()]).optional(),
	hasDate: z.union([z.stringbool(), z.boolean()]).optional(),
	includeEmpty: z.union([z.stringbool(), z.boolean()]).optional().default(false),
	page: z.coerce.number().int().min(0).optional().default(0),
	pageSize: z.coerce.number().int().min(1).optional()
});

export type MatchListParams = z.infer<typeof matchListParamsSchema>;

export function parseMatchListParams(params: URLSearchParams): MatchListParams {
	return matchListParamsSchema.parse(paramsToObject(params, ['state']));
}

export async function listMatches(user: User | null, params: MatchListParams) {
	const {
		rosterId,
		divisionId,
		seasonId,
		state,
		isBracket,
		hasDate,
		includeEmpty,
		page,
		pageSize
	} = params;

	const results = await db.query.match.findMany({
		...matchCardQuery,
		// retrieve one extra to determine if there should be a next page
		limit: pageSize ? pageSize + 1 : undefined,
		offset: pageSize ? page * pageSize : undefined,
		where: {
			AND: [
				// if includeEmpty is false, filter out matches that have no rosters assigned to them
				...(!includeEmpty ? [notEmptyFilter()] : []),
				rosterFilter(rosterId),
				hasDateFilter(hasDate),
				hiddenMatchFilter(user),
				matchContextFilter({ seasonId, divisionId })
			],
			groupId: isNull(isBracket),
			state: {
				in: state
			}
		}
	});

	const hasNextPage = pageSize ? results.length > pageSize : false;
	const shownResults = results.slice(0, pageSize);

	return { results: shownResults, hasNextPage };
}

function notEmptyFilter() {
	return {
		OR: [
			{
				rosterAId: {
					isNotNull: true as const
				}
			},
			{
				rosterBId: {
					isNotNull: true as const
				}
			}
		]
	};
}

function rosterFilter(rosterId: string | undefined) {
	return {
		// check if our target roster is involved in the match
		// if rosterId is undefined, this will always be true
		OR: [
			{
				rosterAId: rosterId
			},
			{
				rosterBId: rosterId
			}
		]
	};
}

function hasDateFilter(hasDate: boolean | undefined) {
	return {
		OR: [
			{
				// if scheduled, check if it has a scheduled date
				state: MatchState.SCHEDULED,
				scheduledAt: isNull(hasDate === true ? false : undefined)
			},
			{
				// if played, check if it has a played date
				state: MatchState.PLAYED,
				playedAt: isNull(hasDate === true ? false : undefined)
			},
			{
				// otherwise, ignore the date
				state: {
					notIn: [MatchState.SCHEDULED, MatchState.PLAYED]
				}
			}
		]
	};
}
