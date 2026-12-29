import type {
	FullNestedDivision,
	Hero,
	Match,
	Member,
	Placement,
	PlacementWithFinalMatch,
	Roster,
	SeasonSummary,
	UnresolvedMatch
} from '#lib/types.ts';

export type OverlayRosterMember = Member & {
	player: {
		signatureHeroes: {
			hero: Hero;
		}[];
	};
};

export type OverlayRoster = Roster & {
	matches: Match[];
	members: OverlayRosterMember[];
	playedIn: SeasonSummary[];
	placements: PlacementWithFinalMatch[];
};

export type OverlayDivision = FullNestedDivision & {
	rosters: Roster[];
	matches: UnresolvedMatch[];
	totalPlayers: number;
};
