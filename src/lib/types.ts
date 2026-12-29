import type { ResolvedPathname } from '$app/types';
import type { Select } from 'bits-ui';
import type { ComponentProps } from 'svelte';
import Tabs from './components/ui/Tabs.svelte';
import type { RoomStatus } from './pick-ban';

export type ListedSeason = {
	id: string;
	name: string;
	slug: string;
	startedAt: Date;
	spinoff: boolean;
};

/** Full rank representation with rank (bronze, silver, etc.) and tier (1-5 where 1 is the highest). */
export type FullRank = {
	rank: Rank;
	tier: number;
};

/**
 * Full rank with the fields nullable.
 * This is useful for database queries, where these two are separate, nullable fields.
 * Both fields should either be null or non-null together.
 */
export type NullableFullRank = {
	rank: Rank | null;
	tier: number | null;
};

/** Legacy rank from Overwatch 1, consisting of a single skill rating number. */
export type LegacyRank = {
	sr: number;
};

export type NullableLegacyRank = {
	sr: number | null;
};

/** Either a full rank or a legacy rank. */
export type AnyRank = FullRank | LegacyRank;

export enum Rank {
	BRONZE = 'bronze',
	SILVER = 'silver',
	GOLD = 'gold',
	PLATINUM = 'platinum',
	EMERALD = 'emerald',
	DIAMOND = 'diamond',
	MASTER = 'master',
	GRANDMASTER = 'grandmaster',
	CHAMPION = 'champion'
}

/** Available social platforms for team and player social media links. */
export enum SocialPlatform {
	YOUTUBE = 'youtube',
	TWITTER = 'twitter',
	DISCORD = 'discord',
	TWITCH = 'twitch',
	TIKTOK = 'tiktok',
	BLUESKY = 'bluesky'
}

export enum Role {
	TANK = 'tank',
	DAMAGE = 'damage',
	SUPPORT = 'support',
	FLEX = 'flex',
	COACH = 'coach',
	MANAGER = 'manager'
}

export enum MatchType {
	GROUP = 'group',
	BRACKET = 'bracket'
}

export enum MatchState {
	SCHEDULED = 'scheduled',
	PLAYED = 'played',
	WALKOVER = 'walkover',
	CANCELLED = 'cancelled'
}

/**
 * One logical slot of a match.
 * The tournament does not have a concept of "home" or "away" teams, instead
 * "A" is usually displayed as the leftmost/top team, whereas "B" is the other.
 */
export enum MatchSlot {
	A = 'a',
	B = 'b'
}

/** The format of a bracket. */
export enum BracketFormat {
	SINGLE_ELIMINATION = 'single_elimination',
	DOUBLE_ELIMINATION = 'double_elimination'
}

/** Which lane of a bracket a match belongs to. */
export enum BracketSide {
	UPPER = 'upper',
	LOWER = 'lower',
	GRAND_FINAL = 'grand_final'
}

export enum SubmissionStatus {
	PENDING = 'pending',
	APPROVED = 'approved',
	REJECTED = 'rejected'
}

/**
 * Base information used to identify seasons, divisions, groups, etc.
 * See the #lib/server/db/helpers.ts file for the equivalent query definitions.
 */
export type EntitySummary = {
	id: string;
	name: string;
	slug: string;
};

/**
 * Each of the entities below have 5 forms:
 * - Base/full form: all information about the entity excluding its parent entities.
 * 	 This closely mimics the rows in the database except for foreign keys (e.g. division's seasonId).
 *
 * - Summary: a scaled down version of the base form, only containing the id, name and slug.
 *   Used to not over-fetch data when querying for nested entities.
 *
 * - Nested: a generic type that defines the shape of relationships between entities, e.g. a group has a division,
 *   which has a season.
 *
 * - Nested summary: an alias for a nested type where all entities are in their summary form.
 *
 * - Full nested: an alias for a nested type where all entities are in their full form.
 *
 * When methods operate on these entities, they should if possible operate on the generic nested types, as
 * that allows the caller to both use the summary and full forms of the entities as needed. See `flattenGroup`
 * in #lib/server/db/util.ts for an example of this.
 *
 * Corresponding database queries are defined in #lib/server/db/helpers.ts.
 */

export type SeasonSummary = EntitySummary;
export type Season = SeasonSummary & {
	startedAt: Date;
	endedAt: Date | null;
	legacyRanks: boolean;
	legacySeeding: boolean;
	spinoff: boolean;
	checkinOpen: boolean;
	hidden: boolean;
};

export type DivisionSummary = EntitySummary;
export type Division = DivisionSummary & {
	playoffLine: number | null;
	groupwiseStandings: boolean;
};
export type NestedDivision<S, D> = D & {
	season: S;
};
export type NestedDivisionSummary = NestedDivision<SeasonSummary, DivisionSummary>;
export type FullNestedDivision = NestedDivision<Season, Division>;

export type GroupSummary = EntitySummary;
export type Group = GroupSummary;
export type NestedGroup<S, D, G> = G & {
	division: NestedDivision<S, D>;
};
export type NestedGroupSummary = NestedGroup<SeasonSummary, DivisionSummary, GroupSummary>;
export type FullNestedGroup = NestedGroup<Season, Division, Group>;

// Brackets do not have a URL slug.
export type BracketSummary = Omit<EntitySummary, 'slug'>;
export type Bracket = BracketSummary & {
	division: Division;
	format: BracketFormat;
};
export type NestedBracket<S, D, B> = B & {
	division: NestedDivision<S, D>;
};
export type NestedBracketSummary = NestedBracket<SeasonSummary, DivisionSummary, BracketSummary>;
export type FullNestedBracket = NestedBracket<Season, Division, Bracket>;

export type Member = {
	role: Role;
	rank: Rank | null;
	tier: number | null;
	sr: number | null;
	isCaptain: boolean;
	registeredName: string | null;
	player: {
		id: string | null;
		battletag: string;
	};
};

export type MemberWithProfile = Member & {
	profile: GameProfileEntryWithDate;
};

export type Roster = {
	id: string;
	name: string;
	slug: string;
	resigned?: boolean;
	initialSeed?: number | null;
	color?: string | null;
};

export type RosterWithGroup<S, D, G> = Roster & {
	group: NestedGroup<S, D, G>;
};
export type RosterWithGroupSummary = RosterWithGroup<SeasonSummary, DivisionSummary, GroupSummary>;

export type FullRoster<S, D, G> = RosterWithGroup<S, D, G> & {
	members: Member[];
};
export type FullRosterSummary = FullRoster<SeasonSummary, DivisionSummary, GroupSummary>;

export type Social = {
	platform: SocialPlatform;
	url: string;
};

export type MatchRoomSummary = {
	id: string;
	status: RoomStatus;
};

/**
 * All essential match information except for rosters.
 */
export type MatchWithoutRosters = {
	id: string;
	teamAScore: number;
	teamBScore: number;
	draws: number;
	teamANote: string | null;
	teamBNote: string | null;
	state: MatchState;
	playedAt: Date | null;
	scheduledAt: Date | null;
	vodUrl: string | null;
	/** The round of this match within its bracket. A value of 0 indicates the *final* round, i.e. the grand final. */
	round: number | null;
	/** Where the winner of this match advances in a bracket, if anywhere. */
	nextMatchId: string | null;
	/** Which lane of the bracket the match belongs to. Only set for bracket matches. */
	bracketSide: BracketSide | null;
	/** Where the loser advances in a double-elimination bracket, if anywhere. */
	loserNextMatchId: string | null;
	/** Which slot of the next match the winner advances into. */
	nextSlot: MatchSlot | null;
	/** Which slot of the loser's next match the loser advances into. */
	loserSlot: MatchSlot | null;
};

/**
 * A match with roster IDs that have not been resolved to full roster objects.
 */
export type UnresolvedMatch = MatchWithoutRosters & {
	rosterAId: string | null;
	rosterBId: string | null;
};

/**
 * A match with roster IDs, and an order number within its bracket.
 */
export type UnresolvedMatchWithOrder = UnresolvedMatch & {
	order: number;
};

/**
 * A full match with resolved roster objects.
 */
export type Match = MatchWithoutRosters & {
	rosterA: MatchRoster | null;
	rosterB: MatchRoster | null;
};

/**
 * A match with resolved roster objects including seeds within their division.
 */
export type MatchWithSeeds = MatchWithoutRosters & {
	rosterA: MatchRosterWithSeed | null;
	rosterB: MatchRosterWithSeed | null;
	/** Pick-ban room summaries, included where matches are loaded for match cards. */
	rooms?: MatchRoomSummary[];
};

/**
 * A resolved match with its associated group and bracket context, along with seeds.
 *
 * Generic over the representation of group and bracket, which can be either summary or full forms.
 * Exactly one of group or bracket should be present, depending on the match type.
 */
export type MatchWithSeedsAndContext<S, D, G, B> = MatchWithSeeds & {
	group: NestedGroup<S, D, G> | null;
	bracket: NestedBracket<S, D, B> | null;
};
export type MatchWithSeedsAndContextSummary = MatchWithSeedsAndContext<
	SeasonSummary,
	DivisionSummary,
	GroupSummary,
	BracketSummary
>;
export type MatchWithSeedsAndFullContext = MatchWithSeedsAndContext<
	Season,
	Division,
	Group,
	Bracket
>;

/**
 * The minimal roster representation within a match.
 */
export type MatchRoster = EntitySummary;

export type MatchRosterWithSeed = MatchRoster & {
	seed: number;
};

/**
 * A resolved match with its associated group and bracket context.
 * Exactly one of group or bracket should be present, depending on the match type.
 *
 * Generic over the representation of group and bracket, which can be either summary or full forms.
 */
export type MatchWithContext<S, D, G, B> = Match & {
	group: NestedGroup<S, D, G> | null;
	bracket: NestedBracket<S, D, B> | null;
	/** Pick-ban room summaries, included where matches are loaded for match cards. */
	rooms?: MatchRoomSummary[];
};
export type MatchWithContextSummary = MatchWithContext<
	SeasonSummary,
	DivisionSummary,
	GroupSummary,
	BracketSummary
>;
export type MatchWithFullContext = MatchWithContext<Season, Division, Group, Bracket>;

/**
 * A subset of the full match type used for logical operations,
 * e.g., calculating seeds and generating brackets.
 */
export type LogicalMatch = {
	teamAScore: number;
	teamBScore: number;
	draws: number;
	state: MatchState;
	rosterAId: string | null;
	rosterBId: string | null;
	round: number | null;
};

export type SeasonState = 'upcoming' | 'ongoing' | 'ended';

export type BracketWinner = {
	roster: MatchRoster;
	bracket: NestedBracketSummary;
};

export type TournamentState = {
	season: Season;
} & (
	| { status: 'ongoing' } // active season
	| { status: 'offseason'; winners: BracketWinner[] } // season has ended before next registration is published
	| { status: 'upcoming'; registrationOpensAt: Date | null } // before registration opens
	| { status: 'registration'; registrationClosesAt: Date | null } // during registration
	| { status: 'starting'; startsAt: Date | null } // after registration closed but before season start
);

export type SelectItem = Exclude<Select.RootProps['items'], undefined>[number];
export type TabItem<T> = ComponentProps<typeof Tabs<T>>['items'][number];

export type Crumb = {
	label: string;
	href: ResolvedPathname;
};

export type DropdownItem = {
	label: string;
	icon?: string;
	hidden?: boolean;
} & (
	| { type: 'button'; href?: ResolvedPathname; onclick?: () => void }
	| { type: 'checkbox'; checked: boolean; onchange: (value: boolean) => void }
);

export type Theme = 'light' | 'dark';

export type Preferences = {
	theme: Theme;
	spoilerMode: boolean;
};

export type GameProfile = {
	avatarUrl: string;
	name: string;
	title: string | null;
	slug: string;
};

export type GameProfileEntry =
	| ({ status: 'found' } & GameProfile)
	| { status: 'ambiguous'; candidates: GameProfile[] }
	| { status: 'missing' }
	| { status: 'error'; error: string };

export type GameProfileEntryWithDate = { date: string } & GameProfileEntry;

export type ChipColor = 'gray' | 'yellow' | 'green' | 'accent' | 'red';

export type Placement = {
	best: number;
	worst: number;
};

export type PlacementWithFinalMatch = Placement & { finalMatch: MatchWithContextSummary | null };

export type SearchItem = {
	id: string;
	href: ResolvedPathname;
	name: string;
	subtitle?: string | null;
	image?: string | null;
	type: 'player' | 'roster' | 'season';
};

export type PlayerAward = {
	id: string;
	division: NestedDivisionSummary | null;
	motivation: string | null;
};

export type AwardType = {
	id: string;
	name: string;
	showDivision: boolean;
	imageUrl: string | null;
	description: string | null;
};

export type Hero = {
	name: string;
	slug: string;
	role: Role;
};

export type TeamSubmission = {
	data: TeamSubmissionData;
	info: TeamSubmissionInfo;
};

export type TeamSubmissionData = {
	name: string;
	captainDiscordUsername: string;
	members: Member[];
};

export type TeamSubmissionInfo = {
	id: string;
	name: string;
	status: SubmissionStatus;
	createdAt: Date;
	reviewedAt: Date | null;
	editedAt: Date | null;
};

export type PlayerCheckin = {
	discordId: string;
	checkedInAt: Date;
};

export type MatchLineState = 'hidden' | 'visible' | 'highlighted';

export type ListedRoom = {
	id: string;
	status: RoomStatus;
	match: MatchWithContextSummary;
};
