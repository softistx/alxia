import { dirname, isAbsolute, relative, resolve } from 'node:path';

// Whether `path` is `dir` or under it. `src/mod` does not hold `src/modules`.
export function inside(dir: string, path: string): boolean {
	const rest = relative(dir, path);
	return (
		rest === '' ||
		!(rest === '..' || rest.startsWith('../') || isAbsolute(rest))
	);
}

// The deepest of `dirs` holding `path`.
export function deepest(
	dirs: readonly string[],
	path: string,
): string | undefined {
	let best: string | undefined;
	for (const dir of dirs) {
		if (inside(dir, path) && (!best || dir.length > best.length)) best = dir;
	}
	return best;
}

// `public.js` and `public.ts` name the file `public`.
export function stripExtension(path: string): string {
	return path.replace(/\.(?:[cm]?[jt]s)$/, '');
}

// The aliases, longest prefix first, so `@/kernel/` wins over `@/`.
export function sortAliases(
	aliases: Readonly<Record<string, string>> = {},
): [string, string][] {
	return Object.entries(aliases).sort((a, b) => b[0].length - a[0].length);
}

// The absolute path a specifier of `file` stands for: a relative one, or one
// that starts with an alias prefix (at a `/` boundary, so `@` does not take
// `@nxgt/x`). A package import gives undefined.
export function resolveSpecifier(
	file: string,
	specifier: string,
	aliases: readonly [string, string][],
): string | undefined {
	if (specifier.startsWith('.')) return resolve(dirname(file), specifier);
	for (const [prefix, folder] of aliases) {
		const slashed = prefix.endsWith('/');
		if (
			specifier === prefix ||
			specifier.startsWith(slashed ? prefix : `${prefix}/`)
		) {
			return resolve(folder, specifier.slice(prefix.length).replace(/^\//, ''));
		}
	}
	return undefined;
}
