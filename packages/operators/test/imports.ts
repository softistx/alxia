import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const SPECIFIER = /(?:\bfrom|\bimport)\s*\(?\s*'([^']+)'/g;

const fileOf = (path: string) =>
	existsSync(`${path}.ts`) ? `${path}.ts` : `${path}/index.ts`;

/**
 * Every package named by `entry` and the files it reaches, type imports
 * included: they end up in the published `.d.ts`.
 */
export function reachedImports(entry: string): string[] {
	const seen = new Set<string>();
	const packages = new Set<string>();
	const visit = (file: string) => {
		if (seen.has(file)) return;
		seen.add(file);
		for (const [, name = ''] of readFileSync(file, 'utf8').matchAll(
			SPECIFIER,
		)) {
			if (name.startsWith('.')) visit(fileOf(resolve(dirname(file), name)));
			else packages.add(name);
		}
	};
	visit(entry);
	return [...packages].sort();
}
