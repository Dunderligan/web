import {
	pgTable,
	text,
	boolean,
	uuid,
	pgEnum,
	integer,
	unique,
	primaryKey,
	timestamp,
	type AnyPgColumn,
	check,
	index,
	jsonb
} from 'drizzle-orm/pg-core';
import { enumToPgEnum, xor } from './util';
import { isNotNull, isNull, or, sql } from 'drizzle-orm';
import {
	BracketFormat,
	BracketSide,
	MatchSlot,
	MatchState,
	MatchType,
	Rank,
	Role,
	SocialPlatform,
	SubmissionStatus,
	type TeamSubmissionData
} from '../../../types';
import { user } from './auth';
import { citext } from '../custom-types';

export const season = pgTable(
	'season',
	{
		id: uuid().primaryKey().defaultRandom(),
		name: text().notNull(),
		slug: text().notNull().unique(),
		startedAt: timestamp().notNull(),
		endedAt: timestamp(),
		legacyRanks: boolean().notNull().default(false),
		legacySeeding: boolean().notNull().default(false),
		hidden: boolean().notNull().default(false),
		spinoff: boolean().notNull().default(false),
		checkinOpen: boolean().notNull().default(false)
	},
	(t) => [index('season_name_gin_idx').using('gin', t.name.op('gin_trgm_ops'))]
);

export const division = pgTable(
	'division',
	{
		id: uuid().primaryKey().defaultRandom(),
		name: text().notNull(),
		slug: text().notNull(),
		playoffLine: integer(),
		groupwiseStandings: boolean().notNull().default(false),
		seasonId: uuid()
			.notNull()
			.references(() => season.id, { onDelete: 'cascade' })
	},
	(t) => [
		unique().on(t.slug, t.seasonId),
		index('division_name_gin_idx').using('gin', t.name.op('gin_trgm_ops'))
	]
);

export const group = pgTable(
	'group',
	{
		id: uuid().primaryKey().defaultRandom(),
		name: text().notNull(),
		slug: text().notNull(),
		divisionId: uuid()
			.notNull()
			.references(() => division.id, { onDelete: 'cascade' })
	},
	(t) => [
		unique().on(t.slug, t.divisionId),
		index('group_name_gin_idx').using('gin', t.name.op('gin_trgm_ops'))
	]
);

export const team = pgTable('team', {
	id: uuid().primaryKey().defaultRandom()
});

export const roster = pgTable(
	'roster',
	{
		id: uuid().primaryKey().defaultRandom(),
		name: text().notNull(),
		slug: text().notNull(),
		teamId: uuid()
			.notNull()
			.references(() => team.id, { onDelete: 'cascade' }),
		groupId: uuid()
			.notNull()
			.references(() => group.id, { onDelete: 'cascade' }),
		resigned: boolean().notNull().default(false),
		initialSeed: integer(),
		color: text()
	},
	(t) => [
		index('roster_name_gin_idx').using('gin', t.name.op('gin_trgm_ops')),
		check('roster_color_format', sql`${t.color} is null or ${t.color} ~ '^#[0-9a-f]{6}$'`)
	]
);

export const socialPlatformEnum = pgEnum('social_platform', enumToPgEnum(SocialPlatform));

export const teamSocial = pgTable(
	'team_social',
	{
		id: uuid().primaryKey().defaultRandom(),
		platform: socialPlatformEnum().notNull(),
		url: text().notNull(),
		teamId: uuid()
			.notNull()
			.references(() => team.id, { onDelete: 'cascade' })
	},
	(t) => [unique().on(t.teamId, t.platform)]
);

export const playerSocial = pgTable(
	'player_social',
	{
		id: uuid().primaryKey().defaultRandom(),
		platform: socialPlatformEnum().notNull(),
		url: text().notNull(),
		playerId: uuid()
			.notNull()
			.references(() => player.id, { onDelete: 'cascade' })
	},
	(t) => [unique().on(t.playerId, t.platform)]
);

export const player = pgTable(
	'player',
	{
		id: uuid().primaryKey().defaultRandom(),
		battletag: citext().notNull().unique(),
		pronouns: text(),
		description: text(),
		overwatchProfileSlug: text()
	},
	(t) => [index('player_battletag_gin_idx').using('gin', t.battletag.op('gin_trgm_ops'))]
);

export const awardType = pgTable(
	'award_type',
	{
		id: uuid().primaryKey().defaultRandom(),
		name: text().notNull(),
		showDivision: boolean().notNull().default(true),
		imageUrl: text(),
		description: text()
	},
	(t) => [unique().on(t.name)]
);

export const playerAward = pgTable('player_award', {
	id: uuid().primaryKey().defaultRandom(),
	awardTypeId: uuid()
		.notNull()
		.references(() => awardType.id, { onDelete: 'cascade' }),
	playerId: uuid()
		.notNull()
		.references(() => player.id, { onDelete: 'cascade' }),
	divisionId: uuid().references(() => division.id, { onDelete: 'cascade' }),
	motivation: text()
});

export const rankEnum = pgEnum('rank', enumToPgEnum(Rank));

export const roleEnum = pgEnum('role', enumToPgEnum(Role));

export const matchStateEnum = pgEnum('match_state', enumToPgEnum(MatchState));

export const matchSlotEnum = pgEnum('match_slot', enumToPgEnum(MatchSlot));

export const bracketFormatEnum = pgEnum('bracket_format', enumToPgEnum(BracketFormat));

export const bracketSideEnum = pgEnum('bracket_side', enumToPgEnum(BracketSide));

export const member = pgTable(
	'member',
	{
		playerId: uuid()
			.notNull()
			.references(() => player.id, { onDelete: 'cascade' }),
		rosterId: uuid()
			.notNull()
			.references(() => roster.id, { onDelete: 'cascade' }),
		rank: rankEnum(),
		tier: integer(),
		sr: integer(),
		role: roleEnum().notNull(),
		isCaptain: boolean().notNull().default(false),
		// if the player was registered using a different battletag/name than player.battletag
		registeredName: text()
	},
	(t) => [
		primaryKey({ columns: [t.playerId, t.rosterId] }),
		check('tier_range', sql`${t.tier} >= 1 AND ${t.tier} <= 5`),
		check('not_both_legacy_sr_and_tier', or(isNull(t.sr), isNull(t.tier))!)
	]
);

export const matchType = pgEnum('match_type', enumToPgEnum(MatchType));

export const match = pgTable(
	'match',
	{
		id: uuid().primaryKey().defaultRandom(),
		/** If the match is a group match, a reference to the group. Otherwise, must be null. */
		groupId: uuid().references(() => group.id, { onDelete: 'cascade' }),
		/** If the match is a bracket match, a reference to the bracket. Otherwise, must be null. */
		bracketId: uuid().references(() => bracket.id, { onDelete: 'cascade' }),
		rosterAId: uuid().references(() => roster.id, { onDelete: 'set null' }),
		rosterBId: uuid().references(() => roster.id, { onDelete: 'set null' }),
		teamAScore: integer().notNull().default(0),
		teamBScore: integer().notNull().default(0),
		draws: integer().notNull().default(0),
		teamANote: text(),
		teamBNote: text(),
		state: matchStateEnum().notNull().default(MatchState.SCHEDULED),
		playedAt: timestamp(),
		scheduledAt: timestamp(),
		vodUrl: text(),
		/** The next match in the bracket, if any. */
		nextMatchId: uuid().references((): AnyPgColumn => match.id, {
			onDelete: 'set null'
		}),
		/** Which slot of the next match the winner advances into. */
		nextSlot: matchSlotEnum(),
		/** Where the loser advances in a double-elimination bracket, if anywhere. */
		loserNextMatchId: uuid().references((): AnyPgColumn => match.id, {
			onDelete: 'set null'
		}),
		/** Which slot of the loser's next match the loser advances into. */
		loserSlot: matchSlotEnum(),
		/** Which lane of the bracket the match belongs to. Null for group matches. */
		bracketSide: bracketSideEnum(),
		/** Used to determine the order of a matches in a bracket in a stable way. Ignored for group-stage matches. */
		order: integer().notNull().default(0),
		/** The round number in the bracket, where 0 is the grand final, 1 is semifinals, etc. */
		round: integer()
	},
	(t) => [
		// Make sure exactly one of groupId or bracketId is set.
		check('group_xor_bracket', xor(isNotNull(t.groupId), isNotNull(t.bracketId))),
		// Only bracket matches have a bracket side, and all bracket matches must have one.
		check(
			'bracket_side_for_bracket_matches',
			sql`(${t.bracketId} is null) = (${t.bracketSide} is null)`
		)
	]
);

export const bracket = pgTable('bracket', {
	id: uuid().primaryKey().defaultRandom(),
	name: text().notNull(),
	format: bracketFormatEnum().notNull().default(BracketFormat.SINGLE_ELIMINATION),
	divisionId: uuid()
		.notNull()
		.references(() => division.id, { onDelete: 'cascade' })
});

export const registration = pgTable('registration', {
	id: uuid().primaryKey().defaultRandom(),
	seasonId: uuid()
		.unique()
		.references(() => season.id, { onDelete: 'cascade' })
		.notNull(),
	openDate: timestamp().notNull(),
	closeDate: timestamp().notNull(),
	maxPlayers: integer().notNull().default(5),
	minPlayers: integer().notNull().default(5)
});

export const submissionStatusEnum = pgEnum('submission_status', enumToPgEnum(SubmissionStatus));

export const teamSubmission = pgTable('team_submission', {
	id: uuid().primaryKey().defaultRandom(),
	registrationId: uuid()
		.notNull()
		.references(() => registration.id, { onDelete: 'cascade' }),
	submittedById: uuid().references(() => user.id, { onDelete: 'set null' }),
	approvedRosterId: uuid().references(() => roster.id, { onDelete: 'set null' }),
	name: text().notNull(), // keep a copy of data.name for easier searching and fetching
	data: jsonb().$type<TeamSubmissionData>().notNull(),
	createdAt: timestamp().defaultNow().notNull(),
	editedAt: timestamp(),
	reviewedAt: timestamp(),
	reviewedById: uuid().references(() => user.id, { onDelete: 'set null' }),
	status: submissionStatusEnum().notNull().default(SubmissionStatus.PENDING)
});

export const hero = pgTable('hero', {
	id: uuid().primaryKey().defaultRandom(),
	name: text().notNull(),
	slug: text().notNull().unique(),
	role: roleEnum().notNull()
});

export const signatureHero = pgTable(
	'signature_hero',
	{
		playerId: uuid()
			.notNull()
			.references(() => player.id, { onDelete: 'cascade' }),
		heroId: uuid()
			.notNull()
			.references(() => hero.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.playerId, t.heroId] })]
);

export const playerAlias = pgTable(
	'player_alias',
	{
		id: uuid().primaryKey().defaultRandom(),
		name: text().notNull(),
		playerId: uuid()
			.notNull()
			.references(() => player.id, { onDelete: 'cascade' })
	},
	(t) => [
		unique().on(t.name, t.playerId),
		index('player_alias_name_gin_idx').using('gin', t.name.op('gin_trgm_ops'))
	]
);

export const playerCheckin = pgTable(
	'player_checkin',
	{
		playerId: uuid()
			.notNull()
			.references(() => player.id, { onDelete: 'cascade' }),
		seasonId: uuid()
			.notNull()
			.references(() => season.id, { onDelete: 'cascade' }),
		discordId: text().notNull(),
		checkedInAt: timestamp().notNull().defaultNow()
	},
	(t) => [primaryKey({ columns: [t.playerId, t.seasonId] }), unique().on(t.discordId, t.seasonId)]
);
