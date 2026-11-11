import { describe, expect, test } from 'bun:test';
import { fontPrecachePattern } from './font-precache';
import { assetPrecache } from './precache-list';

describe('fontPrecachePattern', () => {
	const pattern = fontPrecachePattern([
		'inter-latin-opsz-normal',
		'bricolage-grotesque-latin-wght-normal',
	]);

	test('matches a hashed woff2 of a listed family', () => {
		expect(pattern.test('inter-latin-opsz-normal-Ab12_-xY.woff2')).toBe(true);
		expect(
			pattern.test('bricolage-grotesque-latin-wght-normal-12345678.woff2'),
		).toBe(true);
	});

	test('rejects another stem, another extension and a missing hash', () => {
		expect(pattern.test('inter-latin-ext-opsz-normal-Ab12_-xY.woff2')).toBe(
			false,
		);
		expect(pattern.test('inter-latin-opsz-normal-Ab12_-xY.woff')).toBe(false);
		expect(pattern.test('inter-latin-opsz-normal.woff2')).toBe(false);
	});

	test('treats a stem as literal text', () => {
		const dotted = fontPrecachePattern(['a.b']);
		expect(dotted.test('a.b-12345678.woff2')).toBe(true);
		expect(dotted.test('axb-12345678.woff2')).toBe(false);
	});

	test('feeds assetPrecache', () => {
		expect(
			assetPrecache(
				['inter-latin-opsz-normal-12345678.woff2', 'x.js'],
				pattern,
			),
		).toEqual([
			{ url: '/assets/inter-latin-opsz-normal-12345678.woff2', revision: null },
		]);
	});

	test('throws without a family', () => {
		expect(() => fontPrecachePattern([])).toThrow('at least one');
	});
});
