import type {
	FullNestedDivision,
	Hero,
	Match,
	Member,
	Roster,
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
};

export type OverlayDivision = FullNestedDivision & {
	rosters: Roster[];
	matches: UnresolvedMatch[];
	totalPlayers: number;
};
