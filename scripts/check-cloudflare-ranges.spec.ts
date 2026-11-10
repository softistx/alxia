import { expect, test } from 'bun:test';
import { drift, parseList } from './check-cloudflare-ranges';

test('parseList keeps one range per line', () => {
	expect(parseList('1.0.0.0/8\r\n\n2.0.0.0/8\n')).toEqual([
		'1.0.0.0/8',
		'2.0.0.0/8',
	]);
});

test('drift names what was added and what was removed', () => {
	expect(drift(['a', 'b'], ['b', 'c'])).toEqual({
		added: ['c'],
		removed: ['a'],
	});
	expect(drift(['a'], ['a'])).toEqual({ added: [], removed: [] });
});
