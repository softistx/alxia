import type { TextRow } from './catalogue';

export type { TextRow };

/**
 * The texts of a migration, code first: `{ 'auth.errors.expired': { en, fr } }`.
 * A code is dotted, so a language-first literal (`{ en: { … } }`) does not
 * type-check.
 */
export type Texts = Readonly<
	Record<`${string}.${string}`, Readonly<Record<string, string>>>
>;

/**
 * What the seed helpers need of the database: two writes. An app implements
 * it over its driver (a `bulkWrite` of upserts, a `deleteMany`), so the
 * package depends on no client. `upsert` adds a row or changes the text a
 * key has in a language; `remove` deletes every row of the keys.
 */
export interface TextStore {
	upsert(rows: readonly TextRow[]): Promise<void>;
	remove(keys: readonly string[]): Promise<void>;
}

/** A `{ code: { en, fr } }` map as rows, sorted by code. A code that lacks a language another has throws, so no migration ships a half-translated code, and so does a language-first map. */
export function seedsOf(texts: Texts): TextRow[] {
	for (const [code, byLanguage] of Object.entries(texts)) {
		if (!code.includes('.'))
			throw new TypeError(
				`translation "${code}" is not a code: codes are dotted ("area.errors.slug"); texts go code first, { code: { en, fr } }, not language first`,
			);
		for (const language of Object.keys(byLanguage))
			if (language.includes('.'))
				throw new TypeError(
					`translation "${code}" has a language "${language}" that looks like a code: texts go code first, { code: { en, fr } }`,
				);
	}
	const languages = [
		...new Set(
			Object.values(texts).flatMap((byLanguage) => Object.keys(byLanguage)),
		),
	];
	return Object.keys(texts)
		.sort()
		.flatMap((key) =>
			languages.map((language) => {
				const text = (
					texts as Readonly<Record<string, Record<string, string>>>
				)[key]?.[language];
				if (text === undefined)
					throw new TypeError(`translation "${key}" has no ${language} text`);
				return { key, language, text };
			}),
		);
}

/** For a migration's `up`: adds the texts, or changes the text a code has in a language. Never deletes. */
export async function upsertTexts(
	store: TextStore,
	texts: Texts,
): Promise<void> {
	const rows = seedsOf(texts);
	if (rows.length > 0) await store.upsert(rows);
}

/**
 * For the `down` of a migration that CREATED its codes: deletes them in every
 * language. Takes the migration's texts or just the codes. Wrong for a
 * rewording, which would delete codes that existed before: use `restoreTexts`.
 */
export async function removeTexts(
	store: TextStore,
	codes: Texts | readonly string[],
): Promise<void> {
	const keys = Array.isArray(codes)
		? (codes as readonly string[])
		: Object.keys(codes);
	if (keys.length > 0) await store.remove([...new Set(keys)]);
}

/**
 * For the `down` of a migration that REWORDED existing codes: writes the
 * previous wording back, so a rollback restores the old texts instead of
 * deleting the codes.
 */
export async function restoreTexts(
	store: TextStore,
	previous: Texts,
): Promise<void> {
	await upsertTexts(store, previous);
}
