import {
	boolean,
	check,
	index,
	integer,
	jsonb,
	pgEnum,
	pgTable,
	text,
	timestamp,
	unique,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';
import { isNotNull, sql } from 'drizzle-orm';
import { enumToPgEnum, xor } from './util';
import { bracket, group, match, matchSlotEnum, season } from './tournament';
import { user } from './auth';
import {
	DecisionPoint,
	MapOutcome,
	PickBanMapType,
	RoomCloseReason,
	RoomMapReportState,
	RoomStatus,
	WinCondition,
	type DecisionValue
} from '../../../pick-ban/types';
import type { ResolvedPickBanConfig } from '../../../pick-ban/config';

export const gamemode = pgTable('gamemode', {
	id: uuid().primaryKey().defaultRandom(),
	name: text().notNull(),
	slug: text().notNull().unique(),
	active: boolean().notNull().default(true)
});

export const map = pgTable(
	'map',
	{
		id: uuid().primaryKey().defaultRandom(),
		name: text().notNull(),
		slug: text().notNull().unique(),
		gamemodeId: uuid()
			.notNull()
			.references(() => gamemode.id, { onDelete: 'cascade' }),
		active: boolean().notNull().default(true)
	},
	(t) => [index('map_gamemode_id_idx').on(t.gamemodeId)]
);

export const winConditionEnum = pgEnum('win_condition', enumToPgEnum(WinCondition));
export const mapTypeEnum = pgEnum('pick_ban_map_type', enumToPgEnum(PickBanMapType));

/**
 * Pick and ban rule configuration owned by a season.
 *
 * Values are partial: an unset property inherits from the season's global
 * configuration, then from less specific applied scopes, then from the
 * documented defaults. A season has exactly one global configuration.
 */
export const pickBanConfig = pgTable(
	'pick_ban_config',
	{
		id: uuid().primaryKey().defaultRandom(),

		seasonId: uuid()
			.notNull()
			.references(() => season.id, { onDelete: 'cascade' }),
		name: text().notNull(),
		/** The season-wide base configuration, applied to matches without a more specific one. */
		isGlobal: boolean().notNull().default(false),

		enabled: boolean(),
		decisionTimeoutSeconds: integer(),
		allowConcedeFirstBan: boolean(),
		winCondition: winConditionEnum(),
		mapCount: integer(),
		mapType: mapTypeEnum(),
		setAllowedMapIds: boolean().notNull().default(false),
		allowedMapIds: uuid().array(),
		setAllowedGamemodeIds: boolean().notNull().default(false),
		allowedGamemodeIds: uuid().array(),
		setFirstGamemodeId: boolean().notNull().default(false),
		firstGamemodeId: uuid().references(() => gamemode.id, { onDelete: 'set null' }),
		restrictUsedGamemodes: boolean(),
		fixedMapIds: uuid().array()
	},
	(t) => [
		unique('pick_ban_config_season_name_key').on(t.seasonId, t.name),
		uniqueIndex('pick_ban_config_season_global_key')
			.on(t.seasonId)
			.where(sql`${t.isGlobal}`),
		check('pick_ban_config_map_count', sql`${t.mapCount} is null or ${t.mapCount} >= 1`),
		check(
			'pick_ban_config_timeout',
			sql`${t.decisionTimeoutSeconds} is null or ${t.decisionTimeoutSeconds} >= 1`
		)
	]
);

/**
 * Assigns a pick and ban configuration to a scope. Each scope may have at most
 * one configuration:
 * - a group applies to every match in that group;
 * - a bracket without a round applies to every match in the bracket;
 * - a bracket with a round applies to the matches in that bracket round.
 *
 * A bracket round configuration is layered on top of the bracket-wide one,
 * which is layered on top of the season's global configuration.
 */
export const appliedPickBanConfig = pgTable(
	'applied_pick_ban_config',
	{
		id: uuid().primaryKey().defaultRandom(),
		pickBanConfigId: uuid()
			.notNull()
			.references(() => pickBanConfig.id, { onDelete: 'cascade' }),
		bracketId: uuid().references(() => bracket.id, { onDelete: 'cascade' }),
		groupId: uuid().references(() => group.id, { onDelete: 'cascade' }),
		round: integer()
	},
	(t) => [
		check('applied_pick_ban_config_scope', xor(isNotNull(t.bracketId), isNotNull(t.groupId))),
		check(
			'applied_pick_ban_config_round',
			sql`${t.round} is null or (${t.round} >= 0 and ${t.bracketId} is not null)`
		),
		unique('applied_pick_ban_config_scope_key')
			.on(t.bracketId, t.groupId, t.round)
			.nullsNotDistinct(),
		index('applied_pick_ban_config_config_id_idx').on(t.pickBanConfigId)
	]
);

export const roomStatusEnum = pgEnum('room_status', enumToPgEnum(RoomStatus));
export const roomCloseReasonEnum = pgEnum('room_close_reason', enumToPgEnum(RoomCloseReason));

/** The live pick-ban session for one match. */
export const room = pgTable(
	'room',
	{
		id: uuid().primaryKey().defaultRandom(),
		matchId: uuid()
			.notNull()
			.references(() => match.id, { onDelete: 'cascade' }),
		status: roomStatusEnum().notNull().default(RoomStatus.OPEN),
		/** A monotically increasing counter that is bumped for each transaction that modifies any part of the room state. */
		version: integer().notNull().default(0),
		/** A snapshot of the configuration at room creation, so that config edits cannot rewrite history. */
		configSnapshot: jsonb().$type<ResolvedPickBanConfig>().notNull(),
		/** Seed/placement snapshot used for the first map's first-ban team. */
		teamASeed: integer().notNull(),
		teamBSeed: integer().notNull(),
		currentMapIndex: integer().notNull().default(0),
		/** Server-authoritative deadline for the open decision point, or null when none is open. */
		nextDeadlineAt: timestamp({ withTimezone: true }),
		closeReason: roomCloseReasonEnum(),
		closedAt: timestamp({ withTimezone: true }),
		createdById: uuid().references(() => user.id, { onDelete: 'set null' }),
		cancelledById: uuid().references(() => user.id, { onDelete: 'set null' }),
		createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		uniqueIndex('room_one_active_per_match_idx')
			.on(t.matchId)
			.where(sql`${t.status} in ('open', 'in_progress')`),
		index('room_next_deadline_at_idx').on(t.nextDeadlineAt),
		index('room_status_idx').on(t.status),
		check('room_seeds', sql`${t.teamASeed} >= 0 and ${t.teamBSeed} >= 0`),
		check('room_current_map_index', sql`${t.currentMapIndex} >= 0`)
	]
);

export const roomMapReportStateEnum = pgEnum(
	'room_map_report_state',
	enumToPgEnum(RoomMapReportState)
);
export const mapOutcomeEnum = pgEnum('map_outcome', enumToPgEnum(MapOutcome));

/** One map (game) within a room. */
export const roomMap = pgTable(
	'room_map',
	{
		id: uuid().primaryKey().defaultRandom(),
		roomId: uuid()
			.notNull()
			.references(() => room.id, { onDelete: 'cascade' }),
		/** Zero-based game index within the match. */
		index: integer().notNull(),
		/** Null until the map is picked or assigned from a fixed pool. */
		mapId: uuid().references(() => map.id, { onDelete: 'restrict' }),
		firstBanSlot: matchSlotEnum().notNull(),
		reportState: roomMapReportStateEnum().notNull().default(RoomMapReportState.PENDING),
		outcome: mapOutcomeEnum(),
		decisionsCompletedAt: timestamp({ withTimezone: true }),
		resultRecordedAt: timestamp({ withTimezone: true }),
		/** An admin who resolved a disputed map report, or reported the result before the team captains did. */
		resolvedById: uuid().references(() => user.id, { onDelete: 'set null' }),
		createdAt: timestamp({ withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		unique('room_map_room_index_key').on(t.roomId, t.index),
		index('room_map_room_id_idx').on(t.roomId),
		index('room_map_map_id_idx').on(t.mapId),
		check('room_map_index', sql`${t.index} >= 0`)
	]
);

export const decisionPointEnum = pgEnum('decision_point', enumToPgEnum(DecisionPoint));

/** Append-only decision log. Exactly one decision is recorded per room map and decision point. */
export const roomDecision = pgTable(
	'room_decision',
	{
		id: uuid().primaryKey().defaultRandom(),
		roomMapId: uuid()
			.notNull()
			.references(() => roomMap.id, { onDelete: 'cascade' }),
		point: decisionPointEnum().notNull(),
		slot: matchSlotEnum().notNull(),
		value: jsonb().$type<DecisionValue>().notNull(),
		/** True when the server took the decision because the timer expired. */
		automatic: boolean().notNull().default(false),
		/** The acting captain or admin. Null for automatic decisions and deleted users. */
		actorUserId: uuid().references(() => user.id, { onDelete: 'set null' }),
		createdAt: timestamp({ withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		unique('room_decision_point_key').on(t.roomMapId, t.point),
		index('room_decision_room_map_id_idx').on(t.roomMapId)
	]
);

/** A captain's independent per-map result report. */
export const roomReport = pgTable(
	'room_report',
	{
		id: uuid().primaryKey().defaultRandom(),
		roomMapId: uuid()
			.notNull()
			.references(() => roomMap.id, { onDelete: 'cascade' }),
		slot: matchSlotEnum().notNull(),
		outcome: mapOutcomeEnum().notNull(),
		submittedById: uuid().references(() => user.id, { onDelete: 'set null' }),
		submittedAt: timestamp({ withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		unique('room_report_map_slot_key').on(t.roomMapId, t.slot),
		index('room_report_room_map_id_idx').on(t.roomMapId)
	]
);
