import { describe, expect, it } from 'vitest';
import {
	configPriority,
	DEFAULT_PICK_BAN_CONFIG,
	InvalidPickBanConfigError,
	normalizeValues,
	PickBanConfigError,
	resolveConfig,
	validateConfig,
	type PickBanConfigValues
} from './config';
import { PickBanMapType, WinCondition, type AppliedConfigScope } from './types';
import { MAP } from './test-helpers';

function row(partial: Partial<PickBanConfigValues> = {}): PickBanConfigValues {
	return {
		enabled: null,
		decisionTimeoutSeconds: null,
		allowConcedeFirstBan: null,
		winCondition: null,
		mapCount: null,
		mapType: null,
		setAllowedMapIds: false,
		allowedMapIds: null,
		setAllowedGamemodeIds: false,
		allowedGamemodeIds: null,
		setFirstGamemodeId: false,
		firstGamemodeId: null,
		restrictUsedGamemodes: null,
		fixedMapIds: null,
		...partial
	};
}

describe('resolveConfig', () => {
	it('returns the documented defaults without any rows', () => {
		expect(resolveConfig([])).toEqual(DEFAULT_PICK_BAN_CONFIG);
		expect(DEFAULT_PICK_BAN_CONFIG.enabled).toBe(false);
		expect(DEFAULT_PICK_BAN_CONFIG.decisionTimeoutSeconds).toBe(60);
		expect(DEFAULT_PICK_BAN_CONFIG.winCondition).toBe(WinCondition.FIRST_TO);
		expect(DEFAULT_PICK_BAN_CONFIG.mapCount).toBe(3);
		expect(DEFAULT_PICK_BAN_CONFIG.allowConcedeFirstBan).toBe(true);
		expect(DEFAULT_PICK_BAN_CONFIG.mapType).toBe(PickBanMapType.POOL);
	});

	it('throws a config error when the resolved config is invalid', () => {
		expect(() => resolveConfig([row({ mapCount: 0 })])).toThrow(InvalidPickBanConfigError);
	});

	it('merges rows from least to most specific', () => {
		const config = resolveConfig([
			row({ enabled: true, decisionTimeoutSeconds: 20 }),
			row({ mapCount: 5, winCondition: WinCondition.FIXED_MAPS }),
			row({ decisionTimeoutSeconds: 30 })
		]);

		expect(config.enabled).toBe(true);
		expect(config.decisionTimeoutSeconds).toBe(30);
		expect(config.mapCount).toBe(5);
		expect(config.winCondition).toBe(WinCondition.FIXED_MAPS);
	});

	it('lets a later row override an earlier value', () => {
		const config = resolveConfig([
			row({ decisionTimeoutSeconds: 10 }),
			row({ decisionTimeoutSeconds: 20 }),
			row({ decisionTimeoutSeconds: 30 })
		]);

		expect(config.decisionTimeoutSeconds).toBe(30);
	});

	it('inherits values that a later row leaves unset', () => {
		const config = resolveConfig([
			row({ enabled: true, mapCount: 5 }),
			row({ decisionTimeoutSeconds: 25 })
		]);

		expect(config.enabled).toBe(true);
		expect(config.mapCount).toBe(5);
		expect(config.decisionTimeoutSeconds).toBe(25);
	});

	it('inherits a list when the child only overrides the list', () => {
		const config = resolveConfig([
			row({ setAllowedMapIds: true, allowedMapIds: [MAP.antarctic, MAP.busan] }),
			row({ setAllowedMapIds: true, allowedMapIds: [MAP.dorado] })
		]);

		expect(config.allowedMapIds).toEqual([MAP.dorado]);
	});

	it('inherits and overrides a gamemode subset', () => {
		const config = resolveConfig([
			row({ setAllowedGamemodeIds: true, allowedGamemodeIds: ['control', 'escort'] }),
			row({ setAllowedGamemodeIds: true, allowedGamemodeIds: ['hybrid'] })
		]);

		expect(config.allowedGamemodeIds).toEqual(['hybrid']);
	});

	it('can switch off a parent gamemode restriction', () => {
		const config = resolveConfig([
			row({ setAllowedGamemodeIds: true, allowedGamemodeIds: ['control'] }),
			row({ setAllowedGamemodeIds: true, allowedGamemodeIds: null })
		]);

		expect(config.allowedGamemodeIds).toBeNull();
	});

	it('can switch off a parent map restriction', () => {
		const config = resolveConfig([
			row({ setAllowedMapIds: true, allowedMapIds: [MAP.antarctic] }),
			row({ setAllowedMapIds: true, allowedMapIds: null })
		]);

		expect(config.allowedMapIds).toBeNull();
	});

	it('can switch off an inherited first gamemode', () => {
		const config = resolveConfig([
			row({ setFirstGamemodeId: true, firstGamemodeId: 'control' }),
			row({ setFirstGamemodeId: true, firstGamemodeId: null })
		]);

		expect(config.firstGamemodeId).toBeNull();
	});

	it('can switch off an inherited fixed map pool', () => {
		const config = resolveConfig([
			row({ mapType: PickBanMapType.FIXED, fixedMapIds: [MAP.antarctic, MAP.busan, MAP.dorado] }),
			row({ mapType: PickBanMapType.POOL })
		]);

		expect(config.mapType).toBe(PickBanMapType.POOL);
	});

	it('keeps an inherited fixed map list when only the list changes', () => {
		const config = resolveConfig([
			row({ mapType: PickBanMapType.FIXED, fixedMapIds: [MAP.antarctic, MAP.busan, MAP.dorado] }),
			row({ fixedMapIds: [MAP.dorado, MAP.rialto, MAP.midtown] })
		]);

		expect(config.mapType).toBe(PickBanMapType.FIXED);
		expect(config.fixedMapIds).toEqual([MAP.dorado, MAP.rialto, MAP.midtown]);
	});
});

describe('validateConfig', () => {
	it('accepts default config', () => {
		expect(validateConfig(DEFAULT_PICK_BAN_CONFIG)).toBeNull();
	});

	it('rejects a non-positive map count', () => {
		expect(validateConfig({ ...DEFAULT_PICK_BAN_CONFIG, mapCount: 0 })).toBe(
			PickBanConfigError.INVALID_MAP_COUNT
		);
	});

	it('rejects a non-positive timeout', () => {
		expect(validateConfig({ ...DEFAULT_PICK_BAN_CONFIG, decisionTimeoutSeconds: 0 })).toBe(
			PickBanConfigError.INVALID_DECISION_TIMEOUT
		);
	});

	it('rejects an empty restricted allowed-map list', () => {
		expect(validateConfig({ ...DEFAULT_PICK_BAN_CONFIG, allowedMapIds: [] })).toBe(
			PickBanConfigError.EMPTY_ALLOWED_MAPS
		);
	});

	it('rejects an empty restricted gamemode list', () => {
		expect(validateConfig({ ...DEFAULT_PICK_BAN_CONFIG, allowedGamemodeIds: [] })).toBe(
			PickBanConfigError.EMPTY_ALLOWED_GAMEMODES
		);
	});

	it('rejects duplicate allowed gamemodes', () => {
		expect(
			validateConfig({
				...DEFAULT_PICK_BAN_CONFIG,
				allowedGamemodeIds: ['gamemode-control', 'gamemode-control']
			})
		).toBe(PickBanConfigError.DUPLICATE_ALLOWED_GAMEMODES);
	});

	it('rejects duplicate allowed maps', () => {
		expect(
			validateConfig({
				...DEFAULT_PICK_BAN_CONFIG,
				allowedMapIds: [MAP.antarctic, MAP.antarctic]
			})
		).toBe(PickBanConfigError.DUPLICATE_ALLOWED_MAPS);
	});

	it('rejects a fixed map pool without maps', () => {
		expect(
			validateConfig({
				...DEFAULT_PICK_BAN_CONFIG,
				mapType: PickBanMapType.FIXED,
				fixedMapIds: null
			})
		).toBe(PickBanConfigError.MISSING_FIXED_MAPS);
		expect(
			validateConfig({ ...DEFAULT_PICK_BAN_CONFIG, mapType: PickBanMapType.FIXED, fixedMapIds: [] })
		).toBe(PickBanConfigError.MISSING_FIXED_MAPS);
	});

	it('rejects a fixed map pool with duplicates', () => {
		expect(
			validateConfig({
				...DEFAULT_PICK_BAN_CONFIG,
				mapType: PickBanMapType.FIXED,
				fixedMapIds: [MAP.antarctic, MAP.antarctic, MAP.busan]
			})
		).toBe(PickBanConfigError.DUPLICATE_FIXED_MAPS);
	});

	it('allows a fixed map pool of the required length', () => {
		expect(
			validateConfig({
				...DEFAULT_PICK_BAN_CONFIG,
				mapType: PickBanMapType.FIXED,
				fixedMapIds: [MAP.antarctic, MAP.busan, MAP.dorado]
			})
		).toBeNull();
	});
});

describe('normalizeValues', () => {
	it('clears values that are ignored by a boolean flag', () => {
		const values = row({
			setAllowedMapIds: false,
			allowedMapIds: [MAP.antarctic, MAP.busan],
			setAllowedGamemodeIds: false,
			allowedGamemodeIds: ['control', 'escort'],
			setFirstGamemodeId: false,
			firstGamemodeId: 'control'
		});

		const normalized = normalizeValues(values);

		expect(normalized.allowedMapIds).toBeNull();
		expect(normalized.allowedGamemodeIds).toBeNull();
		expect(normalized.firstGamemodeId).toBeNull();
	});

	it('does not clear values that are not ignored', () => {
		const values = row({
			setAllowedMapIds: true,
			allowedMapIds: [MAP.antarctic, MAP.busan],
			setAllowedGamemodeIds: true,
			allowedGamemodeIds: ['control', 'escort'],
			setFirstGamemodeId: true,
			firstGamemodeId: 'control'
		});

		const normalized = normalizeValues(values);

		expect(normalized.allowedMapIds).toEqual([MAP.antarctic, MAP.busan]);
		expect(normalized.allowedGamemodeIds).toEqual(['control', 'escort']);
		expect(normalized.firstGamemodeId).toBe('control');
	});
});

describe('configPriority', () => {
	it('orders scopes from least to most specific', () => {
		const scopes: AppliedConfigScope[] = [
			{ bracketId: null, groupId: null, round: null },
			{ bracketId: null, groupId: 'group-1', round: null },
			{ bracketId: null, groupId: 'group-1', round: 1 },
			{ bracketId: 'bracket-1', groupId: null, round: null },
			{ bracketId: 'bracket-1', groupId: null, round: 1 }
		];

		for (let i = 0; i < scopes.length - 1; i++) {
			const a = scopes[i];
			const b = scopes[i + 1];

			expect(configPriority(a)).toBeLessThan(configPriority(b));
		}
	});
});
