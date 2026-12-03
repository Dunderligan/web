import { listMatches, matchListParamsSchema } from '#lib/server/match-list.ts';
import { getRequestEvent, query } from '$app/server';

export const queryMatches = query(matchListParamsSchema, async (params) => {
	const { locals } = getRequestEvent();
	return await listMatches(locals.user, params);
});
