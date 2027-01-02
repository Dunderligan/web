import { describe, expect, it } from 'vitest';
import { parseMatchListParams } from './match-list';
import { MatchState } from '#lib/types.ts';

const DUMMY_UUID = '00000000-0000-0000-0000-000000000000';

describe('parseMatchListParams', () => {
	it('applies defaults for empty params', () => {
		expect(parseMatchListParams(new URLSearchParams())).toEqual({
			rosterId: undefined,
			divisionId: undefined,
			seasonId: undefined,
			page: 0,
			isBracket: undefined,
			hasDate: undefined,
			includeEmpty: false,
			pageSize: undefined,
			state: undefined
		});
	});

	it('parses states', () => {
		expect(parseMatchListParams(new URLSearchParams('state=scheduled&state=played')).state).toEqual(
			[MatchState.SCHEDULED, MatchState.PLAYED]
		);
	});

	it('parses comma-separated states', () => {
		expect(parseMatchListParams(new URLSearchParams('state=scheduled,played')).state).toEqual([
			MatchState.SCHEDULED,
			MatchState.PLAYED
		]);
	});

	it('parses mixed states', () => {
		expect(
			parseMatchListParams(new URLSearchParams('state=scheduled,played&state=walkover')).state
		).toEqual([MatchState.SCHEDULED, MatchState.PLAYED, MatchState.WALKOVER]);
	});

	it('deduplicates states', () => {
		expect(
			parseMatchListParams(new URLSearchParams('state=scheduled,played&state=scheduled')).state
		).toEqual([MatchState.SCHEDULED, MatchState.PLAYED]);
	});

	it('parses inverted states', () => {
		expect(parseMatchListParams(new URLSearchParams('state=!scheduled,!played')).state).toEqual([
			MatchState.WALKOVER,
			MatchState.CANCELLED
		]);
	});

	it('ignores inverted states when combined with regular states', () => {
		expect(
			parseMatchListParams(new URLSearchParams('state=!scheduled,!walkover&state=walkover')).state
		).toEqual([MatchState.WALKOVER]);
	});

	it('drops unrecognised states', () => {
		expect(parseMatchListParams(new URLSearchParams('state=bogus')).state).toEqual([]);
	});

	it('parses booleans and numbers', () => {
		const params = parseMatchListParams(
			new URLSearchParams(
				`isBracket=true&hasDate=false&includeEmpty=true&page=2&pageSize=25&rosterId=${DUMMY_UUID}`
			)
		);

		expect(params.isBracket).toBe(true);
		expect(params.hasDate).toBe(false);
		expect(params.includeEmpty).toBe(true);
		expect(params.page).toBe(2);
		expect(params.pageSize).toBe(25);
		expect(params.rosterId).toBe(DUMMY_UUID);
	});
});
