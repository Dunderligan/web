import { db } from '#lib/server/db.ts';
import { entityQuery, nestedGroupSummaryQuery } from '#lib/server/db/helpers.js';
import { listMatches, parseMatchListParams } from '#lib/server/match-list.ts';

export const load = async ({ url, locals }) => {
	const params = parseMatchListParams(url.searchParams);
	params.pageSize = params.pageSize ?? 10;

	const roster = params.rosterId ? await fetchRoster(params.rosterId) : null;
	const division = params.divisionId ? await fetchDivision(params.divisionId) : null;

	const { results, hasNextPage } = await listMatches(locals.user, params);

	return { matches: results, hasNextPage, params, roster, division };
};

async function fetchRoster(id: string) {
	return await db.query.roster.findFirst({
		where: { id },
		with: {
			group: nestedGroupSummaryQuery
		},
		...entityQuery
	});
}

async function fetchDivision(id: string) {
	return await db.query.division.findFirst({
		where: { id },
		with: {
			season: entityQuery
		},
		...entityQuery
	});
}
