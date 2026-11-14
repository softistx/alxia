import { describe, expect, test } from 'bun:test';
import {
	catalogueOf,
	catalogueVersion,
	messagesOf,
	resolveCatalogue,
	stableJson,
	type Tree,
} from './catalogue';

const rows = [
	{ key: 'a.errors.x', language: 'en', text: 'X' },
	{ key: 'a.errors.x', language: 'fr', text: 'Xf' },
	{ key: 'a.errors.y', language: 'fr', text: 'Yf' },
];

describe('catalogueOf', () => {
	test('builds the nested tree of one language', () => {
		expect(catalogueOf(rows, 'fr')).toEqual({
			a: { errors: { x: 'Xf', y: 'Yf' } },
		});
		expect(catalogueOf(rows, 'en')).toEqual({ a: { errors: { x: 'X' } } });
	});
	test('refuses a key that is a message and a branch', () => {
		const clash = [
			{ key: 'a', language: 'en', text: '1' },
			{ key: 'a.b', language: 'en', text: '2' },
		];
		expect(() => catalogueOf(clash, 'en')).toThrow(
			'both a message and a branch',
		);
		expect(() => catalogueOf([...clash].reverse(), 'en')).toThrow(
			'both a message and a branch',
		);
	});
	test('refuses prototype keys with their own error', () => {
		for (const key of ['__proto__.x', 'a.constructor', 'prototype'])
			expect(() =>
				catalogueOf([{ key, language: 'en', text: 'a' }], 'en'),
			).toThrow(`"${key}" names a prototype member`);
	});
	test('refuses empty segments', () => {
		for (const key of ['a..b', '', '.a', 'a.'])
			expect(() =>
				catalogueOf([{ key, language: 'en', text: 'a' }], 'en'),
			).toThrow(`"${key}" has an empty segment`);
	});
});

describe('messagesOf', () => {
	test('takes each code from the first language of the chain that has it, skipping the missing', () => {
		const chain = [catalogueOf(rows, 'en'), catalogueOf(rows, 'fr')];
		expect(
			messagesOf(chain, ['a.errors.y', 'a.errors.x', 'a.errors.z']),
		).toEqual([
			{ code: 'a.errors.y', message: 'Yf' },
			{ code: 'a.errors.x', message: 'X' },
		]);
	});
});

describe('messagesOf with a flat dotted key', () => {
	test('reads a flat key of a tree without crashing', () => {
		const flat = { 'a.errors.x': 'Flat' } as unknown as Tree;
		expect(messagesOf([flat], ['a.errors.x', 'a.errors.y'])).toEqual([
			{ code: 'a.errors.x', message: 'Flat' },
		]);
	});
});

describe('version', () => {
	test('is stable across key order and instances', () => {
		const a = { a: { x: '1', y: '2' }, b: '3' };
		const b = { b: '3', a: { y: '2', x: '1' } };
		expect(stableJson(a)).toBe(stableJson(b));
		expect(catalogueVersion([a])).toBe(catalogueVersion([b]));
		expect(catalogueVersion([a])).toMatch(/^[0-9a-f]{32}$/);
	});
	test('is stable across row order', () => {
		expect(resolveCatalogue(rows, ['fr', 'en']).version).toBe(
			resolveCatalogue([...rows].reverse(), ['fr', 'en']).version,
		);
	});
	test('changes with any text', () => {
		const changed = rows.map((r, i) => (i === 2 ? { ...r, text: 'Y!' } : r));
		expect(resolveCatalogue(changed, ['fr', 'en']).version).not.toBe(
			resolveCatalogue(rows, ['fr', 'en']).version,
		);
	});
});

describe('resolveCatalogue', () => {
	test('refuses an empty chain in types', () => {
		// @ts-expect-error an empty chain
		expect(() => resolveCatalogue(rows, [])).not.toThrow();
	});
	test('resolves the chain, the messages and the version', () => {
		const c = resolveCatalogue(rows, ['en', 'fr']);
		expect(c.language).toBe('en');
		expect(c.chain).toEqual([
			{ a: { errors: { x: 'X' } } },
			{ a: { errors: { x: 'Xf', y: 'Yf' } } },
		]);
		expect(c.messages(['a.errors.y'])).toEqual([
			{ code: 'a.errors.y', message: 'Yf' },
		]);
	});
});
