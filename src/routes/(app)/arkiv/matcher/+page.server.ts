import { db } from '#lib/server/db.ts';
import { entityQuery, nestedGroupQuery } from '#lib/server/db/helpers.js';
import { listMatches, parseMatchListParams } from '#lib/server/match-list.ts';

export const load = async ({ url, locals }) => {
	const params = parseMatchListParams(url.searchParams);
	params.pageSize = params.pageSize ?? 10;

	const roster = params.rosterId ? await fetchRoster(params.rosterId) : null;
	const division = params.divisionId ? await fetchDivision(params.divisionId) : null;

	const query = listMatches(locals.user, params);

	return { query, params, roster, division };
};

async function fetchRoster(id: string) {
	return await db.query.roster.findFirst({
		where: { id },
		with: {
			group: nestedGroupQuery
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
