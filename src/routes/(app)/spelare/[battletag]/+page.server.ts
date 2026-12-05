import { getFinalMatch, getRosterPlacement, resolvedMatchToLogical } from '#lib/match.ts';
import { db, schema } from '#lib/server/db.ts';
import {
	entityQuery,
	fullMatchWithContextSummaryQuery,
	memberQuery,
	nestedDivisionQuery,
	nestedGroupQuery
} from '#lib/server/db/helpers.ts';
import { hiddenGroupFilter } from '#lib/server/db/hidden.ts';
import overwatch from '#lib/server/overwatch.ts';
import { error } from '@sveltejs/kit';
import { eq, inArray, not, sql, and } from 'drizzle-orm';

const finalMatchQuery = {
	...fullMatchWithContextSummaryQuery,
	limit: 1,
	where: {
		round: {
			isNotNull: true
		}
	},
	orderBy: {
		round: 'asc'
	}
} as const;

export const load = async ({ params, locals }) => {
	const battletag = params.battletag.replace('-', '#');

	const player = await db.query.player.findFirst({
		where: {
			battletag
		},
		with: {
			socials: {
				columns: {
					platform: true,
					url: true
				}
			},
			memberships: {
				columns: memberQuery.columns,
				where: {
					roster: {
						group: hiddenGroupFilter(locals.user)
					}
				},
				with: {
					roster: {
						...entityQuery,
						with: {
							group: nestedGroupQuery,
							matchesAsA: finalMatchQuery,
							matchesAsB: finalMatchQuery
						}
					}
				}
			},
			signatureHeroes: {
				columns: {},
				with: {
					hero: true
				}
			},
			aliases: true,
			awards: {
				columns: {
					id: true,
					motivation: true
				},
				with: {
					awardType: true,
					division: nestedDivisionQuery
				}
			}
		}
	});

	if (!player) {
		throw error(404);
	}

	const divisionIds = player.memberships.map((m) => m.roster.group.division.id);

	const { group, roster } = schema;

	const divisionCounts = await db
		.select({
			divisionId: group.divisionId,
			rosterCount: sql<number>`count(*)`
		})
		.from(roster)
		.innerJoin(group, eq(roster.groupId, group.id))
		.where(and(inArray(group.divisionId, divisionIds), not(roster.resigned)))
		.groupBy(group.divisionId);

	const rosterCountByDivision = new Map(
		divisionCounts.map((tuple) => [tuple.divisionId, tuple.rosterCount])
	);

	// calculate placements and final matches to each membership
	const memberships = player.memberships.map(({ roster, ...membership }) => {
		const rosterCount = rosterCountByDivision.get(roster.group.division.id) ?? 0;

		const finalMatch = getFinalMatch([...roster.matchesAsA, ...roster.matchesAsB]);

		const placement = getRosterPlacement(
			roster.id,
			rosterCount,
			finalMatch ? resolvedMatchToLogical(finalMatch) : null
		);

		return {
			...membership,
			roster,
			finalMatch,
			placement
		};
	});

	const profile = await overwatch.getProfile(battletag, player.overwatchProfileSlug);

	return {
		profile,
		player: {
			...player,
			memberships
		}
	};
};
