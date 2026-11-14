import { describe, expect, test } from 'bun:test';
import {
	removeTexts,
	restoreTexts,
	seedsOf,
	type TextRow,
	type TextStore,
	type Texts,
	upsertTexts,
} from './seeds';

function memory(): TextStore & { rows: Map<string, TextRow> } {
	const rows = new Map<string, TextRow>();
	return {
		rows,
		async upsert(list) {
			for (const r of list) rows.set(`${r.key}|${r.language}`, r);
		},
		async remove(keys) {
			for (const [id, r] of rows) if (keys.includes(r.key)) rows.delete(id);
		},
	};
}
const texts = {
	'a.errors.x': { en: 'X', fr: 'Xf' },
	'a.errors.w': { en: 'W', fr: 'Wf' },
};

describe('seedsOf', () => {
	test('one row per code and language, sorted by code', () => {
		expect(seedsOf(texts)).toEqual([
			{ key: 'a.errors.w', language: 'en', text: 'W' },
			{ key: 'a.errors.w', language: 'fr', text: 'Wf' },
			{ key: 'a.errors.x', language: 'en', text: 'X' },
			{ key: 'a.errors.x', language: 'fr', text: 'Xf' },
		]);
	});
	test('refuses a code with a language missing', () => {
		expect(() =>
			seedsOf({ 'a.x': { en: 'x', fr: 'y' }, 'b.y': { en: 'z' } }),
		).toThrow('"b.y" has no fr text');
	});
	test('refuses language-first texts, at run time and in types', () => {
		// @ts-expect-error a code is dotted: `en` is a language, not a code
		const transposed = () => seedsOf({ en: { 'a.errors.x': 'X' } });
		expect(transposed).toThrow('"en" is not a code');
		const sneaked = { en: { 'a.errors.x': 'X' } } as unknown as Texts;
		expect(() => seedsOf(sneaked)).toThrow('language first');
		const dotted = { 'a.x': { 'a.errors.x': 'X' } };
		expect(() => seedsOf(dotted)).toThrow('looks like a code');
	});
	test('empty texts give no rows', () => {
		expect(seedsOf({})).toEqual([]);
	});
});

describe('upsertTexts / removeTexts / restoreTexts', () => {
	test('up creates, removeTexts deletes the codes the migration created', async () => {
		const store = memory();
		await upsertTexts(store, texts);
		expect(store.rows.size).toBe(4);
		await removeTexts(store, texts);
		expect(store.rows.size).toBe(0);
	});
	test('removeTexts accepts a list of codes', async () => {
		const store = memory();
		await upsertTexts(store, texts);
		await removeTexts(store, ['a.errors.x']);
		expect([...store.rows.values()].map((r) => r.key)).toEqual([
			'a.errors.w',
			'a.errors.w',
		]);
	});
	test('a rewording rolls back with restoreTexts, not removeTexts', async () => {
		const store = memory();
		const previous = { 'a.errors.x': { en: 'X', fr: 'Xf' } };
		const next = { 'a.errors.x': { en: 'X2', fr: 'Xf2' } };
		await upsertTexts(store, previous);
		await upsertTexts(store, next);
		await restoreTexts(store, previous);
		expect(store.rows.get('a.errors.x|fr')?.text).toBe('Xf');
		expect(store.rows.size).toBe(2);

		const wrong = memory();
		await upsertTexts(wrong, previous);
		await upsertTexts(wrong, next);
		await removeTexts(wrong, next);
		expect(wrong.rows.size).toBe(0);
	});
	test('no rows, no store call', async () => {
		let calls = 0;
		const store: TextStore = {
			upsert: async () => void calls++,
			remove: async () => void calls++,
		};
		await upsertTexts(store, {});
		await removeTexts(store, {});
		await restoreTexts(store, {});
		expect(calls).toBe(0);
	});
});
