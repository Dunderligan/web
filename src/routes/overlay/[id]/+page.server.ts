import { compareMatchDates, matchDivision } from '#lib/match.js';
import type { OverlayRoster } from '#lib/overlay/types.js';
import { db, schema } from '#lib/server/db.js';
import {
	bracketQuery,
	fullGroupQuery,
	matchQuery,
	matchRoomSummaryQuery,
	matchWithContextSummaryQuery,
	memberQuery,
	nestedDivisionQuery,
	nestedGroupSummaryQuery
} from '#lib/server/db/helpers.js';
import { hiddenMatchFilter } from '#lib/server/db/hidden.js';
import { loadPickBanRoom } from '#lib/server/pick-ban/load.js';
import { generateDivisionStandings, retrieveRosterPlacements } from '#lib/server/standings.js';
import { MatchState } from '#lib/types.ts';
import { aggregateGroups } from '#lib/util.js';
import { error } from '@sveltejs/kit';
import { countDistinct, eq } from 'drizzle-orm';

export const load = async ({ params, locals }) => {
	const match = await db.query.match.findFirst({
		...matchWithContextSummaryQuery,
		with: {
			...matchWithContextSummaryQuery.with,
			rooms: matchRoomSummaryQuery
		},
		where: {
			...hiddenMatchFilter(locals.user),
			id: params.id
		}
	});

	if (!match) {
		throw error(404, 'Match not found');
	}
	if (!match.rosterA || !match.rosterB) {
		throw error(400, 'Match does not have both rosters assigned');
	}

	const divisionId = matchDivision(match)?.id;
	if (!divisionId) {
		throw new Error('Match does not belong to a division');
	}

	const [bracket, totalPlayers, division] = await Promise.all([
		getBracket(match.bracket?.id ?? null),
		getDivisionPlayerCount(divisionId),
		db.query.division.findFirst({
			...nestedDivisionQuery,
			where: {
				id: divisionId
			},
			with: {
				...nestedDivisionQuery.with,
				groups: fullGroupQuery
			}
		})
	]);
	if (!division) {
		throw error(404, 'Division not found');
	}

	const standings = generateDivisionStandings(division, {
		legacy: division?.season.legacyRanks
	});

	const { groups, ...divisionRest } = division;
	const { rosters, matches } = aggregateGroups(groups);

	const [rosterA, rosterB, pickBan] = await Promise.all([
		getRosterInfo(match.rosterA.id),
		getRosterInfo(match.rosterB.id),
		match.rooms[0] ? loadPickBanRoom(match.rooms[0].id, locals.user) : Promise.resolve(null)
	]);

	return {
		match,
		standings,
		rosterA,
		rosterB,
		pickBan,
		bracket,
		division: {
			...divisionRest,
			rosters,
			matches,
			totalPlayers
		}
	};
};

async function getDivisionPlayerCount(divisionId: string) {
	const { group, member, roster } = schema;

	const [result] = await db
		.select({ count: countDistinct(member.playerId) })
		.from(member)
		.innerJoin(roster, eq(member.rosterId, roster.id))
		.innerJoin(group, eq(roster.groupId, group.id))
		.where(eq(group.divisionId, divisionId));

	return result.count;
}

const memberQueryWithSignatureHeroes = {
	...memberQuery,
	with: {
		player: {
			...memberQuery.with.player,
			with: {
				signatureHeroes: {
					columns: {},
					with: {
						hero: true
					}
				}
			}
		}
	}
} as const;

const rosterMatchQuery = {
	...matchQuery,
	where: {
		state: MatchState.PLAYED,
		groupId: {
			isNotNull: true
		}
	}
} as const;

async function getRosterInfo(rosterId: string): Promise<OverlayRoster> {
	const data = await db.query.roster.findFirst({
		where: {
			id: rosterId
		},
		with: {
			members: memberQueryWithSignatureHeroes,
			matchesAsA: rosterMatchQuery,
			matchesAsB: rosterMatchQuery,
			team: {
				columns: {},
				with: {
					rosters: {
						columns: {
							id: true
						},
						with: {
							group: nestedGroupSummaryQuery
						}
					}
				}
			}
		}
	});

	if (!data) {
		throw error(404, 'Roster not found');
	}

	const { matchesAsA, matchesAsB, team, ...rest } = data;

	const matches = [...matchesAsA, ...matchesAsB].sort((a, b) => compareMatchDates(a, b));
	const playedIn = team.rosters.map((r) => r.group.division.season);

	const placements = await retrieveRosterPlacements(team.rosters.map((r) => r.id));
	placements.delete(rosterId); // ignore the current roster's active placement

	return {
		...rest,
		matches,
		playedIn,
		placements: placements.values().toArray()
	};
}

async function getBracket(bracketId: string | null) {
	if (!bracketId) return null;

	return await db.query.bracket.findFirst({
		...bracketQuery,
		where: {
			id: bracketId
		},
		with: {
			matches: {
				...matchQuery,
				orderBy: {
					order: 'asc'
				}
			}
		}
	});
}

// overall
// - roster info
// - record
// rosters
// - members list
// standings
// - division standings
// - total division players
// - total played matches in division
// - team overview
//    - average rank
//    - placement history
//    - played seasons
//    - starting seed
// - pick-ban
