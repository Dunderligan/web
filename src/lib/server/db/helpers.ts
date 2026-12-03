import { sql, eq } from 'drizzle-orm';
import type { PostgresJsQueryResultHKT } from 'drizzle-orm/postgres-js';
import { db, schema } from '#lib/server/db.ts';
import type { PgColumn, PgTransaction } from 'drizzle-orm/pg-core';
import type { PlayerCheckin } from '#lib/types.ts';
import type relations from './relations';

// Helper queries and functions for database operations.

/**
 * Query with the id, name and slug columns.
 * Commonly used for fetching for rosters, groups, brackets, divisions and seasons
 * (collectively "entities") in nested queries.
 */
// TODO: find a better name for this?
export const entityQuery = {
	columns: {
		id: true,
		name: true,
		slug: true
	}
} as const;

/**
 * Query for the base information about a season.
 */
export const seasonQuery = {
	columns: {
		legacyRanks: true,
		startedAt: true,
		spinoff: true,
		checkinOpen: true,
		...entityQuery.columns
	}
} as const;

/**
 * Query for a division with the parent season nested.
 */
export const nestedDivisionQuery = {
	...entityQuery,
	with: {
		season: seasonQuery
	}
} as const;

/**
 * Query for a group with the parent division (and the division's season) nested.
 */
export const nestedGroupQuery = {
	...entityQuery,
	with: {
		division: nestedDivisionQuery
	}
} as const;

/**
 * Query for a bracket with the parent division (and the division's season) nested.
 */
export const nestedBracketQuery = {
	columns: {
		id: true,
		name: true,
		format: true
	},
	with: {
		division: nestedDivisionQuery
	}
} as const;

/**
 * Query for the base information about a roster participating in matches.
 */
export const rosterQuery = {
	columns: {
		resigned: true,
		...entityQuery.columns
	}
} as const;

/**
 * Default ordering for matches within a group.
 */
export const groupMatchOrder = {
	playedAt: 'desc', // played matches by most recent first
	scheduledAt: 'asc' // order planned by nearest scheduled first
} as const;

export const fullMatchColumns = {
	id: true,
	teamAScore: true,
	teamBScore: true,
	draws: true,
	rosterAId: true,
	rosterBId: true,
	teamANote: true,
	teamBNote: true,
	nextMatchId: true,
	state: true,
	vodUrl: true,
	playedAt: true,
	scheduledAt: true,
	round: true,
	bracketSide: true,
	nextSlot: true,
	loserNextMatchId: true,
	loserSlot: true
} as const;

export const fullMatchQuery = {
	columns: {
		...fullMatchColumns,
		// The IDs are already included in the joined roster objects, don't query them twice
		rosterAId: false,
		rosterBId: false
	},
	orderBy: groupMatchOrder,
	with: {
		rosterA: rosterQuery,
		rosterB: rosterQuery
	}
} as const;

export const fullMatchQueryWithContext = {
	...fullMatchQuery,
	with: {
		...fullMatchQuery.with,
		group: nestedGroupQuery,
		bracket: nestedBracketQuery
	}
} as const;

export const finalMatchQuery = {
	...fullMatchQuery,
	limit: 1,
	orderBy: {
		round: 'asc'
	}
} as const;

export const memberQueryWithoutPlayer = {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	orderBy: (t: any) => sql`${rolesOrder(t.role)}, ${t.playerId} ASC`,
	columns: {
		isCaptain: true,
		tier: true,
		rank: true,
		sr: true,
		role: true,
		registeredName: true
	}
} as const;

export const memberQuery = {
	...memberQueryWithoutPlayer,
	with: {
		player: {
			columns: {
				id: true,
				battletag: true
			}
		}
	}
} as const;

export const fullGroupQuery = {
	orderBy: {
		name: 'asc'
	},
	columns: entityQuery.columns,
	with: {
		rosters: {
			columns: {
				...entityQuery.columns,
				resigned: true,
				initialSeed: true
			}
		},
		matches: {
			orderBy: groupMatchOrder,
			columns: fullMatchColumns
		}
	}
} as const;

export const roomStateQuery = {
	columns: {
		id: true,
		status: true,
		teamASeed: true,
		teamBSeed: true,
		currentMapIndex: true,
		version: true,
		nextDeadlineAt: true,
		closeReason: true,
		closedAt: true,
		createdById: true,
		cancelledById: true,
		createdAt: true,
		updatedAt: true
	},
	with: {
		maps: {
			orderBy: {
				index: 'asc'
			},
			columns: {
				id: false,
				roomId: false
			},
			with: {
				decisions: {
					columns: {
						id: false,
						roomMapId: false
					},
					with: {
						actor: {
							columns: {
								battletag: true
							}
						}
					}
				},
				reports: true
			}
		}
	}
} as const;

export type Transaction = PgTransaction<PostgresJsQueryResultHKT, typeof schema, typeof relations>;

export function rolesOrder(column: PgColumn) {
	return sql`(
		CASE ${column}
			WHEN 'tank' THEN 1
			WHEN 'damage' THEN 2
			WHEN 'support' THEN 3
			WHEN 'flex' THEN 4
			WHEN 'coach' THEN 5
			WHEN 'manager' THEN 6
			ELSE 7
		END
	) ASC`;
}

export function rosterSeasonFilter(seasonId: string) {
	return {
		group: {
			division: {
				season: {
					id: seasonId
				}
			}
		}
	};
}

export function matchContextFilter({
	seasonId,
	divisionId
}: {
	seasonId?: string;
	divisionId?: string;
}) {
	return {
		OR: [
			{
				group: {
					division: {
						id: divisionId,
						season: {
							id: seasonId
						}
					}
				}
			},
			{
				bracket: {
					division: {
						id: divisionId,
						season: {
							id: seasonId
						}
					}
				}
			}
		]
	};
}

export function isNull(isNull: boolean | null | undefined) {
	if (isNull === true) {
		return { isNull: true as const };
	} else if (isNull === false) {
		return { isNotNull: true as const };
	} else {
		return {};
	}
}

/**
 * An SQL ordering that puts "Dunderligan" and "Dunderserien" first, then alphabetically by the provided column.
 *
 * Used for sorting divisions and brackets.
 */
export function divisionOrder(column: PgColumn) {
	return sql`(
		CASE ${column}
			WHEN 'Dunderligan' THEN '0'
			WHEN 'Dunderserien' THEN '0'
			ELSE ${column}
		END
	) ASC`;
}

export type FindPlayerResult =
	| { type: 'found'; player: { id: string; battletag: string } }
	| { type: 'ambiguous'; matches: { id: string; battletag: string }[] }
	| { type: 'missing' };

export async function lookupPlayer(battletag: string): Promise<FindPlayerResult> {
	const name = battletag.split('#')[0];

	// first match only player names, case-insensitively
	const matchingPlayers = await db
		.select({
			id: schema.player.id,
			battletag: schema.player.battletag
		})
		.from(schema.player)
		.where(eq(sql`SPLIT_PART(${schema.player.battletag}, '#', 1)::citext`, name));

	if (matchingPlayers.length == 0) {
		return { type: 'missing' };
	}

	if (battletag.includes('#')) {
		const exactMatch = matchingPlayers.find(
			(match) => match.battletag.toLowerCase() === battletag.toLowerCase()
		);

		if (exactMatch) {
			return { type: 'found', player: exactMatch };
		}

		return { type: 'missing' };
	} else if (matchingPlayers.length === 1) {
		// if we don't have a discriminator, but there's only one matching name,
		// we don't care about the discriminator and just return that player
		return { type: 'found', player: matchingPlayers[0] };
	} else {
		console.log('multiple players with the same name but no discriminator provided');
		// multiple players with the same name but no discriminator provided;
		// we can't determine which one the user meant
		return { type: 'ambiguous', matches: matchingPlayers };
	}
}

export async function lookupOrCreatePlayer(
	tx: Transaction,
	battletag: string
): Promise<{ id: string; battletag: string }> {
	const findResult = await lookupPlayer(battletag);
	switch (findResult.type) {
		case 'found':
			return findResult.player;
		case 'ambiguous':
			throw new Error(
				`Multiple players found with the name "${battletag.split('#')[0]}". Please specify the full battletag.`
			);
		case 'missing':
			break;
	}

	const [newPlayer] = await tx.insert(schema.player).values({ battletag }).returning();
	return { id: newPlayer.id, battletag };
}

export async function retrievePlayerCheckins(
	seasonId: string,
	playerIds: string[]
): Promise<Map<string, PlayerCheckin>> {
	const checkins = await db.query.playerCheckin.findMany({
		where: {
			seasonId: seasonId,
			playerId: {
				in: playerIds
			}
		},
		columns: {
			playerId: true,
			checkedInAt: true,
			discordId: true
		}
	});

	return new Map(checkins.map(({ playerId, ...data }) => [playerId, data]));
}
