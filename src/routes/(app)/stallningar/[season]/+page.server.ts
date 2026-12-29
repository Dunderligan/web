import { compareMatchDates } from '#lib/match.ts';
import { db } from '#lib/server/db.ts';
import {
	divisionOrder,
	fullGroupQuery,
	matchRoomSummaryQuery,
	bracketQuery,
	matchCardQuery,
	divisionQuery
} from '#lib/server/db/helpers.ts';
import { hiddenSeasonFilter } from '#lib/server/db/hidden.js';
import { generateDivisionStandings } from '#lib/server/standings.ts';
import { MatchState } from '#lib/types.ts';
import { aggregateGroups } from '#lib/util.ts';
import { error } from '@sveltejs/kit';

const matchCardGroupQuery = {
	...fullGroupQuery,
	with: {
		...fullGroupQuery.with,
		matches: {
			...fullGroupQuery.with.matches,
			with: {
				rooms: matchRoomSummaryQuery
			}
		}
	}
} as const;

export const load = async ({ params, locals }) => {
	const data = await db.query.season.findFirst({
		where: {
			slug: params.season,
			hidden: hiddenSeasonFilter(locals.user)
		},
		with: {
			divisions: {
				...divisionQuery,
				orderBy: (t) => divisionOrder(t.name),
				with: {
					brackets: {
						...bracketQuery,
						orderBy: (t) => divisionOrder(t.name),
						with: {
							matches: {
								...matchCardQuery,
								orderBy: {
									order: 'asc'
								}
							}
						}
					},
					groups: matchCardGroupQuery
				}
			}
		}
	});

	if (!data) {
		error(404);
	}

	const { divisions, ...season } = data;

	return {
		season,
		divisions: divisions.map((division) => {
			const { rosters, matches } = aggregateGroups(division.groups);

			const tables = generateDivisionStandings(division, { legacy: season.legacySeeding });

			matches.sort((a, b) => compareMatchDates(a, b));
			const latestMatches = matches
				.filter((match) => match.state === MatchState.PLAYED)
				.slice(0, 3);
			const upcomingMatches = matches
				.filter((match) => match.state === MatchState.SCHEDULED)
				.slice(0, 3);

			return {
				rosters,
				tables,
				latestMatches,
				upcomingMatches,
				...division
			};
		})
	};
};
