import {
	calculateStandings,
	type RosterInfo,
	type SeedOptions,
	type TableScore
} from '#lib/standings.ts';
import type { LogicalMatch, PlacementWithFinalMatch } from '#lib/types.ts';
import { aggregateGroups } from '#lib/util.ts';
import { and, eq, inArray, not, sql } from 'drizzle-orm';
import { db, schema } from './db';
import { entityColumns, matchWithContextSummaryQuery, nestedGroupSummaryQuery } from './db/helpers';
import { getFinalMatch, getRosterPlacement, matchToLogical } from '#lib/match.ts';

export type Table = {
	id: string;
	title: string | null;
	adminUrl: string;
	standings: {
		rosterId: string;
		score: TableScore;
	}[];
};

export function generateDivisionStandings<
	G extends { id: string; name: string; rosters: R[]; matches: M[] },
	R extends RosterInfo,
	M extends LogicalMatch
>(
	division: {
		id: string;
		groupwiseStandings: boolean;
		groups: G[];
	},
	seedOptions: SeedOptions
): Table[] {
	let groupings;
	if (division.groupwiseStandings) {
		groupings = division.groups.map((group) => ({
			id: group.id,
			title: group.name,
			matches: group.matches,
			rosters: group.rosters,
			adminUrl: `/admin/grupp/${group.id}`
		}));
	} else {
		const { rosters, matches } = aggregateGroups(division.groups);

		groupings = [
			{
				id: division.id,
				title: null,
				matches,
				rosters,
				adminUrl: `/admin/division/${division.id}`
			}
		];
	}

	const tables = groupings.map(({ matches, rosters, ...table }) => {
		const standings = calculateStandings(rosters, matches, seedOptions);

		return {
			...table,
			standings
		};
	});

	return tables;
}

export function getRosterSeed(tables: Table[], rosterId: string): number | null {
	for (const table of tables) {
		const seed = table.standings.findIndex((row) => row.rosterId === rosterId);
		if (seed !== -1) {
			return seed;
		}
	}
	return null;
}

const bracketMatchQuery = {
	...matchWithContextSummaryQuery,
	where: {
		bracketId: {
			isNotNull: true
		}
	}
} as const;

export async function retrieveRosterPlacements(
	rosterIds: string[]
): Promise<Map<string, PlacementWithFinalMatch>> {
	const rosters = await db.query.roster.findMany({
		where: {
			id: {
				in: rosterIds
			}
		},
		columns: entityColumns,
		with: {
			matchesAsA: bracketMatchQuery,
			matchesAsB: bracketMatchQuery,
			group: nestedGroupSummaryQuery
		}
	});

	const { group, roster } = schema;

	const divisionIds = rosters.map((r) => r.group.division.id);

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

	const placements: Map<string, PlacementWithFinalMatch> = new Map();

	for (const roster of rosters) {
		const divisionRosterCount = rosterCountByDivision.get(roster.group.division.id) ?? 0;

		const finalMatch = getFinalMatch([...roster.matchesAsA, ...roster.matchesAsB]);
		const placement = getRosterPlacement(
			roster.id,
			divisionRosterCount,
			finalMatch ? matchToLogical(finalMatch) : null
		);

		placements.set(roster.id, { ...placement, finalMatch });
	}

	return placements;
}
