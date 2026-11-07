import { describe, expect, test } from 'bun:test';
import { matchesEtag, parseRange } from './range';

describe('parseRange', () => {
	test.each([
		['bytes=0-99', { start: 0, end: 99 }],
		['bytes=100-', { start: 100 }],
		['bytes=-500', { suffix: 500 }],
		['bytes=5-5', { start: 5, end: 5 }],
		['  bytes=1-2 ', { start: 1, end: 2 }],
	])('%p', (header, range) => {
		expect(parseRange(header)).toEqual(range);
	});

	test.each([
		null,
		'',
		'bytes=',
		'bytes=-',
		'bytes=9-3',
		'bytes=0-1,5-6',
		'items=0-1',
		'bytes=a-b',
		'bytes=99999999999999999999-',
	])('%p is ignored: the whole file is served', (header) => {
		expect(parseRange(header)).toBeUndefined();
	});
});

describe('matchesEtag', () => {
	test('exact, weak, a list and *', () => {
		expect(matchesEtag('"a"', '"a"')).toBe(true);
		expect(matchesEtag('W/"a"', '"a"')).toBe(true);
		expect(matchesEtag('"b", "a"', '"a"')).toBe(true);
		expect(matchesEtag('*', '"a"')).toBe(true);
		expect(matchesEtag('"b"', '"a"')).toBe(false);
		expect(matchesEtag(null, '"a"')).toBe(false);
	});
});
