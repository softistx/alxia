import { join } from 'node:path';
import type { Manifest } from './registry';

/**
 * Files a template stores under another name: a published tarball would not
 * hold them — `bun publish`, as `npm publish`, leaves every `.gitignore`
 * out, and Bun leaves `bunfig.toml` out too — or this repository's Biome
 * would refuse them: a `biome.json` with no `"root": false` inside the
 * workspace is a nested root configuration, an error, and the project's
 * own must be a root.
 */
export const RENAMED: Readonly<Record<string, string>> = {
	gitignore: '.gitignore',
	'_bunfig.toml': 'bunfig.toml',
	'_biome.json': 'biome.json',
};

/** The file a source directory declares the files it replaces in; never copied. */
export const OVERRIDES = 'overrides.json';

/**
 * The file a source directory declares the files of an earlier source it
 * drops in (a Dockerfile the repository's root holds once for every app);
 * never copied. A JSON array of paths as they are stored, each of which an
 * earlier source must store.
 */
export const REMOVES = 'removes.json';

/** The file a source adds fields to a manifest with, beside it; never copied. */
export const MANIFEST_MERGE = 'package.merge.json';

/** `path` under the folder a source is laid at (`''` for the project's root). */
const under = (prefix: string, path: string) =>
	prefix === '' ? path : `${prefix}/${path}`;

/** A source written `dir` or `dir:prefix`: where it is stored, and the folder it is laid at. */
export function parseSource(spec: string): { dir: string; prefix: string } {
	const at = spec.indexOf(':');
	return at < 0
		? { dir: spec, prefix: '' }
		: { dir: spec.slice(0, at), prefix: spec.slice(at + 1) };
}

/** The JSON array of paths in `file`, as the files are stored, written under `prefix`. */
async function readPaths(file: string, prefix: string): Promise<string[]> {
	const declared: unknown = await Bun.file(file).json();
	if (
		!Array.isArray(declared) ||
		!declared.every((item) => typeof item === 'string')
	) {
		throw new Error(
			`${file} must be a JSON array of paths, as the files are stored`,
		);
	}
	// Declared by stored name (`gitignore`), compared by written name.
	return declared.map((item) => under(prefix, RENAMED[item] ?? item));
}

interface Source {
	files: Map<string, string>;
	overrides: string[];
	removes: string[];
	merge: { path: string; fields: Manifest } | undefined;
}

/** `dir`'s files by the path they are written at under `prefix`, its declarations apart. */
export async function readSource(dir: string, prefix: string): Promise<Source> {
	const source: Source = {
		files: new Map(),
		overrides: [],
		removes: [],
		merge: undefined,
	};
	for await (const path of new Bun.Glob('**').scan({ cwd: dir, dot: true })) {
		// A Finder file in a local checkout is not the template's.
		if (path.endsWith('.DS_Store')) continue;
		const file = join(dir, path);
		if (path === MANIFEST_MERGE) {
			source.merge = {
				path: under(prefix, 'package.json'),
				fields: await Bun.file(file).json(),
			};
		} else if (path === OVERRIDES) {
			source.overrides = await readPaths(file, prefix);
		} else if (path === REMOVES) {
			source.removes = await readPaths(file, prefix);
		} else source.files.set(under(prefix, RENAMED[path] ?? path), file);
	}
	return source;
}
