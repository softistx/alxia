import { createHash } from 'node:crypto';
import { messageAt } from './lookup';

/** A row of a translations collection. */
export interface TextRow {
	key: string;
	language: string;
	text: string;
}

/** A catalogue as `createI18n` reads it: dotted keys as a nested tree. */
export type Tree = { [key: string]: string | Tree };

export interface MessageView {
	code: string;
	message: string;
}

const unsafe = new Set(['__proto__', 'constructor', 'prototype']);

const clash = (key: string) =>
	new TypeError(`translations: "${key}" is both a message and a branch`);

/**
 * The message tree of one language: the rows that have a text in it
 * (`auth.errors.forbidden` is `{ auth: { errors: { forbidden } } }`). A key
 * that is both a message and the start of another key, that has an empty
 * segment (`a..b`, ``) or that names a prototype member throws: the tree
 * cannot hold it.
 */
export function catalogueOf(rows: readonly TextRow[], language: string): Tree {
	const root: Tree = Object.create(null) as Tree;
	for (const row of rows) {
		if (row.language !== language) continue;
		const path = row.key.split('.');
		if (path.some((step) => step === ''))
			throw new TypeError(
				`translations: "${row.key}" has an empty segment (a key is dotted names, like "area.errors.slug")`,
			);
		if (path.some((step) => unsafe.has(step)))
			throw new TypeError(
				`translations: "${row.key}" names a prototype member (__proto__, constructor or prototype)`,
			);
		const leaf = path.pop() as string;
		let branch = root;
		for (const step of path) {
			const next = branch[step] ?? (Object.create(null) as Tree);
			if (typeof next === 'string') throw clash(row.key);
			branch[step] = next;
			branch = next;
		}
		if (branch[leaf] !== undefined) throw clash(row.key);
		branch[leaf] = row.text;
	}
	return root;
}

/** Every code's message, each from the first tree of `chain` that has it; a code none has is left out. */
export function messagesOf(
	chain: readonly Tree[],
	codes: readonly string[],
): MessageView[] {
	const messages: MessageView[] = [];
	for (const code of codes) {
		for (const tree of chain) {
			const message = messageAt(tree, code);
			if (message === undefined) continue;
			messages.push({ code, message });
			break;
		}
	}
	return messages;
}

/** JSON with the keys of every object sorted: the same tree is the same string whatever the order it was built in. */
export function stableJson(value: unknown): string {
	if (typeof value !== 'object' || value === null)
		return JSON.stringify(value) ?? 'null';
	if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
	const entries = Object.entries(value as Record<string, unknown>)
		.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
		.map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`);
	return `{${entries.join(',')}}`;
}

/**
 * The version of what a language serves: 32 hex characters of the SHA-256 of
 * its chain's key-sorted JSON. It changes with any text and is the same
 * after a restart and on every instance.
 */
export function catalogueVersion(chain: readonly Tree[]): string {
	return createHash('sha256')
		.update(stableJson(chain))
		.digest('hex')
		.slice(0, 32);
}

export interface ResolvedCatalogue {
	/** The first language of the chain. */
	language: string;
	/** One tree per language of the chain, own language first. */
	chain: Tree[];
	version: string;
	/** The messages of `codes`, each from the first language that has it. */
	messages(codes: readonly string[]): MessageView[];
}

/** Resolves `rows` for a language chain (`[own, fallback]`): its trees, its version and its messages. */
export function resolveCatalogue(
	rows: readonly TextRow[],
	languages: readonly [string, ...string[]],
): ResolvedCatalogue {
	const chain = languages.map((language) => catalogueOf(rows, language));
	return {
		language: languages[0],
		chain,
		version: catalogueVersion(chain),
		messages: (codes) => messagesOf(chain, codes),
	};
}
