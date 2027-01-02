import { describe, expect, it } from 'vitest';
import z from 'zod';
import { enumList } from './schemas';

describe('enumList', () => {
	const schema = enumList(z.enum(['red', 'green', 'blue']));

	it('parses a comma-separated string and trims whitespace', () => {
		expect(schema.parse(' blue, red ')).toEqual(['blue', 'red']);
	});

	it('parses an array of enum values and preserves duplicates', () => {
		expect(schema.parse(['green', 'blue', 'green'])).toEqual(['green', 'blue', 'green']);
	});

	it('flattens comma-separated entries inside an array', () => {
		expect(schema.parse(['red,blue', 'green'])).toEqual(['red', 'blue', 'green']);
	});

	it('ignores invalid values and empty entries', () => {
		expect(schema.parse(['red,,unknown', null, 2, 'blue', ' '])).toEqual(['red', 'blue']);
	});

	it('returns the remaining enum values in enum order when given only exclusions', () => {
		expect(schema.parse(' ! green ')).toEqual(['red', 'blue']);
	});

	it('applies multiple exclusions even when invalid values are present', () => {
		expect(schema.parse(['!green,!unknown', '!red', 'unknown'])).toEqual(['blue']);
	});

	it('ignores exclusions when valid inclusions are present', () => {
		expect(schema.parse(['!red,blue', '!blue', 'red'])).toEqual(['blue', 'red']);
	});

	it('returns an empty list when all enum values are excluded', () => {
		expect(schema.parse('!red,!green,!blue')).toEqual([]);
	});

	it.each([
		{ input: ' , ', description: 'a blank list' },
		{ input: [], description: 'an empty array' },
		{ input: undefined, description: 'missing input' },
		{ input: true, description: 'unsupported input' },
		{ input: 'unknown,!unknown', description: 'only invalid values' }
	])('returns an empty list for $description', ({ input }) => {
		expect(schema.parse(input)).toEqual([]);
	});

	it('omits reverse-mapped names when excluding from a TypeScript enum with numeric members', () => {
		enum Status {
			OPEN = 'open',
			CLOSED = 1
		}

		expect(enumList(z.enum(Status)).parse('!open')).toEqual([Status.CLOSED]);
	});
});
