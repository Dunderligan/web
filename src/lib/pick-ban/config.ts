import { PickBanMapType, WinCondition, type AppliedConfigScope, type MatchScope } from './types';

/** A fully resolved configuration, with every setting set to a concrete value. */
export type ResolvedPickBanConfig = {
	enabled: boolean;
	decisionTimeoutSeconds: number;
	allowConcedeFirstBan: boolean;

	winCondition: WinCondition;
	mapCount: number;

	mapType: PickBanMapType;

	/** Restrict available maps. `null` means no restriction. */
	allowedMapIds: string[] | null;
	/** Restrict available gamemodes. `null` means no restriction. */
	allowedGamemodeIds: string[] | null;
	/** Whether to restrict gamemodes so previously picked ones cannot be chosen again. */
	restrictUsedGamemodes: boolean;
	/** Restrict the first gamemode to a specific one. */
	firstGamemodeId: string | null;

	/** A sequence of map ids to play in case mapType is FIXED. */
	fixedMapIds: string[] | null;
};

/**
 * A configuration row as stored for a scope. This struct must be kept flat
 * in order to be stored in a single database row.
 *
 * The `set*` flags and their corresponding properties indicate whether the value is explicitly set in the row.
 * If not, the value is inherited from less specific scopes, falling back up to the global default.
 *
 * The remaining properties are nullable, where a null value means inherit.
 */
export type PickBanConfigValues = {
	enabled: boolean | null;
	decisionTimeoutSeconds: number | null;
	allowConcedeFirstBan: boolean | null;

	winCondition: WinCondition | null;
	mapCount: number | null;

	mapType: PickBanMapType | null;

	setAllowedMapIds: boolean;
	allowedMapIds: string[] | null;

	setAllowedGamemodeIds: boolean;
	allowedGamemodeIds: string[] | null;

	setFirstGamemodeId: boolean;
	firstGamemodeId: string | null;

	restrictUsedGamemodes: boolean | null;

	fixedMapIds: string[] | null;
};

/** A configuration row as stored in the database. */
export type PickBanConfigRow = {
	id: string;
	seasonId: string;
	name: string;
	isGlobal: boolean;
} & PickBanConfigValues;

/** A reason a resolved configuration cannot be used. */
export enum PickBanConfigError {
	INVALID_MAP_COUNT = 'invalid_map_count',
	INVALID_DECISION_TIMEOUT = 'invalid_decision_timeout',
	EMPTY_ALLOWED_MAPS = 'empty_allowed_maps',
	DUPLICATE_ALLOWED_MAPS = 'duplicate_allowed_maps',
	EMPTY_ALLOWED_GAMEMODES = 'empty_allowed_gamemodes',
	DUPLICATE_ALLOWED_GAMEMODES = 'duplicate_allowed_gamemodes',
	MISSING_FIXED_MAPS = 'missing_fixed_maps',
	DUPLICATE_FIXED_MAPS = 'duplicate_fixed_maps'
}

const PICK_BAN_CONFIG_ERROR_MESSAGES: Record<PickBanConfigError, string> = {
	[PickBanConfigError.INVALID_MAP_COUNT]: 'mapCount must be a positive integer',
	[PickBanConfigError.INVALID_DECISION_TIMEOUT]:
		'decisionTimeoutSeconds must be a positive integer',
	[PickBanConfigError.EMPTY_ALLOWED_MAPS]: 'allowedMapIds cannot be empty when defined',
	[PickBanConfigError.DUPLICATE_ALLOWED_MAPS]: 'allowedMapIds contains duplicate maps',
	[PickBanConfigError.EMPTY_ALLOWED_GAMEMODES]: 'allowedGamemodeIds cannot be empty when defined',
	[PickBanConfigError.DUPLICATE_ALLOWED_GAMEMODES]:
		'allowedGamemodeIds contains duplicate gamemodes',
	[PickBanConfigError.MISSING_FIXED_MAPS]: 'fixedMapIds is required when mapType is FIXED',
	[PickBanConfigError.DUPLICATE_FIXED_MAPS]: 'fixedMapIds contains duplicate maps'
};

/** Thrown by `resolveConfig` when the resolved configuration fails validation. */
export class InvalidPickBanConfigError extends Error {
	readonly code: PickBanConfigError;

	constructor(code: PickBanConfigError) {
		super(PICK_BAN_CONFIG_ERROR_MESSAGES[code]);
		this.name = 'InvalidPickBanConfigError';
		this.code = code;
	}
}

/**
 * Documented defaults. Pick and ban is disabled unless a configuration enables it; the
 * timeout is 60 seconds; bans and picks fall back to a random eligible option; conceding
 * the first ban is allowed; and no map or gamemode restrictions apply.
 */
export const DEFAULT_PICK_BAN_CONFIG: ResolvedPickBanConfig = {
	enabled: false,
	decisionTimeoutSeconds: 60,
	allowConcedeFirstBan: true,
	winCondition: WinCondition.FIRST_TO,
	mapCount: 3,
	mapType: PickBanMapType.POOL,
	allowedMapIds: null,
	allowedGamemodeIds: null,
	restrictUsedGamemodes: false,
	firstGamemodeId: null,
	fixedMapIds: null
};

/**
 * Resolves the effective configuration for a match by merging configs from
 * least to most specific. The caller is responsible for ordering the rows,
 * which for a match is:
 * 1. the season's global configuration;
 * 2. the applied bracket-wide or group-wide configuration;
 * 3. the applied bracket round configuration.
 *
 * Every unspecified value falls back to `DEFAULT_PICK_BAN_CONFIG`.
 */
export function resolveConfig(rows: PickBanConfigValues[], validate = true): ResolvedPickBanConfig {
	let resolved = DEFAULT_PICK_BAN_CONFIG;

	// apply each row in order, overriding any values that are set
	for (const row of rows) {
		resolved = applyValues(resolved, row);
	}

	if (validate) {
		const error = validateConfig(resolved);
		if (error) throw new InvalidPickBanConfigError(error);
	}
	return resolved;
}

export function configPriority(appliedRow: AppliedConfigScope): number {
	if (appliedRow.groupId && appliedRow.round !== null) return 4;
	if (appliedRow.groupId) return 3;
	if (appliedRow.bracketId && appliedRow.round !== null) return 2;
	if (appliedRow.bracketId) return 1;
	return 0;
}

export function scopeAppliesToMatch(
	appliedScope: AppliedConfigScope,
	matchScope: MatchScope
): boolean {
	if (appliedScope.groupId && matchScope.groupId !== appliedScope.groupId) return false;
	if (appliedScope.bracketId && matchScope.bracketId !== appliedScope.bracketId) return false;

	if (appliedScope.round !== null && matchScope.round !== appliedScope.round) return false;

	return true;
}

/** Validates a resolved configuration, returning the first error or `null` when it is usable. */
export function validateConfig(config: ResolvedPickBanConfig): PickBanConfigError | null {
	if (!Number.isInteger(config.mapCount) || config.mapCount < 1) {
		return PickBanConfigError.INVALID_MAP_COUNT;
	}

	if (!Number.isInteger(config.decisionTimeoutSeconds) || config.decisionTimeoutSeconds < 1) {
		return PickBanConfigError.INVALID_DECISION_TIMEOUT;
	}

	if (config.allowedMapIds) {
		if (config.allowedMapIds.length === 0) {
			return PickBanConfigError.EMPTY_ALLOWED_MAPS;
		}
		if (new Set(config.allowedMapIds).size !== config.allowedMapIds.length) {
			return PickBanConfigError.DUPLICATE_ALLOWED_MAPS;
		}
	}

	if (config.allowedGamemodeIds) {
		if (config.allowedGamemodeIds.length === 0) {
			return PickBanConfigError.EMPTY_ALLOWED_GAMEMODES;
		}
		if (new Set(config.allowedGamemodeIds).size !== config.allowedGamemodeIds.length) {
			return PickBanConfigError.DUPLICATE_ALLOWED_GAMEMODES;
		}
	}

	if (config.mapType === PickBanMapType.FIXED) {
		if (!config.fixedMapIds || config.fixedMapIds.length === 0) {
			return PickBanConfigError.MISSING_FIXED_MAPS;
		}
		if (new Set(config.fixedMapIds).size !== config.fixedMapIds.length) {
			return PickBanConfigError.DUPLICATE_FIXED_MAPS;
		}
	}

	return null;
}

/**
 * Normalizes configuration values by clearing properties that are explicitly
 * ignored by a boolean flag. Returns a copy of the input object instead of mutating it.
 */
export function normalizeValues(values: PickBanConfigValues): PickBanConfigValues {
	const normalized = { ...values };

	if (!normalized.setAllowedMapIds) normalized.allowedMapIds = null;
	if (!normalized.setAllowedGamemodeIds) normalized.allowedGamemodeIds = null;
	if (!normalized.setFirstGamemodeId) normalized.firstGamemodeId = null;

	return normalized;
}

function applyValues(base: ResolvedPickBanConfig, row: PickBanConfigValues): ResolvedPickBanConfig {
	const next = { ...base };

	if (row.enabled !== null) next.enabled = row.enabled;
	if (row.decisionTimeoutSeconds !== null) next.decisionTimeoutSeconds = row.decisionTimeoutSeconds;
	if (row.allowConcedeFirstBan !== null) next.allowConcedeFirstBan = row.allowConcedeFirstBan;

	if (row.winCondition !== null) next.winCondition = row.winCondition;
	if (row.mapCount !== null) next.mapCount = row.mapCount;

	if (row.mapType !== null) next.mapType = row.mapType;

	if (row.setAllowedMapIds) next.allowedMapIds = row.allowedMapIds;
	if (row.setAllowedGamemodeIds) next.allowedGamemodeIds = row.allowedGamemodeIds;
	if (row.setFirstGamemodeId) next.firstGamemodeId = row.firstGamemodeId;

	if (row.restrictUsedGamemodes !== null) next.restrictUsedGamemodes = row.restrictUsedGamemodes;

	if (row.fixedMapIds !== null) next.fixedMapIds = row.fixedMapIds;

	return next;
}
