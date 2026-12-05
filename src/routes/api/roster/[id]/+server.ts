import { db } from '#lib/server/db.ts';
import { entityQuery, memberQuery, nestedGroupSummaryQuery } from '#lib/server/db/helpers.ts';
import { error } from '@sveltejs/kit';

export const GET = async ({ params }) => {
	const roster = await db.query.roster.findFirst({
		...entityQuery,
		where: {
			id: params.id
		},
		with: {
			group: nestedGroupSummaryQuery,
			members: memberQuery,
			team: {
				columns: {
					id: true
				}
			}
		}
	});

	if (!roster) {
		throw error(404);
	}

	return Response.json(roster);
};
