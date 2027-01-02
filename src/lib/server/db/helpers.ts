import { sql, eq } from 'drizzle-orm';
import type { PostgresJsQueryResultHKT } from 'drizzle-orm/postgres-js';
import { db, schema } from '#lib/server/db.ts';
import type { PgColumn, PgTransaction } from 'drizzle-orm/pg-core';
import type { PlayerCheckin } from '#lib/types.ts';
import type relations from './relations';
import { logger } from '#lib/server/logger.ts';

// Helper queries and functions for database operations.

export const entityColumns = {
	id: true,
	name: true,
	slug: true
} as const;

export const entityQuery = {
	columns: entityColumns
} as const;

export const seasonQuery = true as const;
export const seasonSummaryQuery = entityQuery;

export const divisionQuery = {
	columns: {
		seasonId: false
	}
} as const;
export const nestedDivisionQuery = {
	...divisionQuery,
	with: {
		season: seasonQuery
	}
} as const;
export const divisionSummaryQuery = entityQuery;
export const nestedDivisionSummaryQuery = {
	...divisionSummaryQuery,
	with: {
		season: seasonSummaryQuery
	}
} as const;

export const groupQuery = {
	columns: {
		divisionId: false
	}
} as const;
export const nestedGroupQuery = {
	...groupQuery,
	with: {
		division: nestedDivisionQuery
	}
} as const;
export const groupSummaryQuery = entityQuery;
export const nestedGroupSummaryQuery = {
	...groupSummaryQuery,
	with: {
		division: nestedDivisionSummaryQuery
	}
} as const;

export const bracketQuery = {
	columns: {
		divisionId: false
	}
} as const;
export const nestedBracketQuery = {
	...bracketQuery,
	with: {
		division: nestedDivisionQuery
	}
} as const;
export const bracketSummaryQuery = {
	columns: {
		id: true,
		name: true
	}
} as const;
export const nestedBracketSummaryQuery = {
	...bracketSummaryQuery,
	with: {
		division: nestedDivisionSummaryQuery
	}
} as const;

/**
 * Query for the base information about a roster participating in matches.
 */
export const matchRosterQuery = entityQuery;

/**
 * Default ordering for matches within a group.
 */
export const groupMatchOrder = {
	playedAt: 'desc', // played matches by most recent first
	scheduledAt: 'asc', // order planned by nearest scheduled first
	id: 'asc' // tie-breaker by ID
} as const;

export const matchColumns = {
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

export const matchQuery = {
	columns: {
		...matchColumns,
		// The IDs are already included in the joined roster objects, don't query them twice
		rosterAId: false,
		rosterBId: false
	},
	orderBy: groupMatchOrder,
	with: {
		rosterA: matchRosterQuery,
		rosterB: matchRosterQuery
	}
} as const;

export const matchWithContextSummaryQuery = {
	...matchQuery,
	with: {
		...matchQuery.with,
		group: nestedGroupSummaryQuery,
		bracket: nestedBracketSummaryQuery
	}
} as const;

/**
 * Summary of a match's most recent pick-ban room, for match cards.
 */
export const matchRoomSummaryQuery = {
	columns: {
		id: true,
		status: true
	},
	orderBy: {
		createdAt: 'desc'
	},
	limit: 1
} as const;

export const matchCardQuery = {
	...matchWithContextSummaryQuery,
	with: {
		...matchWithContextSummaryQuery.with,
		rooms: matchRoomSummaryQuery
	}
} as const;

export const finalMatchQuery = {
	...matchQuery,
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
	...groupSummaryQuery,
	orderBy: {
		name: 'asc'
	},
	with: {
		rosters: {
			columns: {
				...entityColumns,
				resigned: true,
				initialSeed: true
			}
		},
		matches: {
			orderBy: groupMatchOrder,
			columns: matchColumns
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
	divisionId,
	bracketId,
	groupId
}: {
	seasonId?: string;
	divisionId?: string;
	bracketId?: string;
	groupId?: string;
}) {
	return {
		OR: [
			{
				group: {
					id: groupId,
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
					id: bracketId,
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
		logger.warn(
			{ battletag, matchCount: matchingPlayers.length },
			'multiple players with the same name but no discriminator provided'
		);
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
