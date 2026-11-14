import type { Catalogues } from './types';

/**
 * The message at the dotted `key` of `catalogue`, or `undefined`: the lookup
 * `@softistx/i18n`'s translator makes, a string — a number or a section of
 * messages is not one, and `@softistx/i18n` 3 would answer it from its own
 * fallback language — so that a language which lacks a key can be told from one whose
 * message happens to be the key itself. A key is a dotted path, or a flat
 * key of the catalogue (tried first, as in lodash's `get`); bracket paths
 * (`a[0]`) are not supported.
 */
export function messageAt(
	catalogue: Readonly<Record<string, unknown>> | undefined,
	key: string,
): string | undefined {
	if (catalogue === undefined) return undefined;
	if (Object.hasOwn(catalogue, key)) {
		const flat = catalogue[key];
		return typeof flat === 'string' ? flat : undefined;
	}
	let at: unknown = catalogue;
	for (const part of key.split('.')) {
		if (typeof at !== 'object' || at === null) return undefined;
		if (!Object.hasOwn(at, part)) return undefined;
		at = (at as Record<string, unknown>)[part];
	}
	return typeof at === 'string' ? at : undefined;
}

/** Whether `catalogue` has a message at the dotted `key` (see `messageAt`). */
export function has(
	catalogue: Readonly<Record<string, unknown>> | undefined,
	key: string,
): boolean {
	return messageAt(catalogue, key) !== undefined;
}

/** The first language of `chain` whose catalogue has `key`. */
export function holder(
	resources: Catalogues,
	chain: readonly string[],
	key: string,
): string | undefined {
	return chain.find((language) =>
		has(
			Object.hasOwn(resources, language) ? resources[language] : undefined,
			key,
		),
	);
}

/** `steps` in order, each once. */
export function unique(...steps: readonly string[]): string[] {
	return [...new Set(steps)];
}
