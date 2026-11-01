import { resolve } from 'node:path';
import { Glob } from 'bun';
import type {
	BoundaryCheck,
	BoundaryConfig,
	BoundaryOptions,
} from './boundaries';

const SOURCES = '**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}';

// Layers as a list of ordered lists.
export function chainsOf(
	layers: BoundaryConfig['layers'] = [],
): readonly (readonly string[])[] {
	return typeof layers[0] === 'string'
		? [layers as readonly string[]]
		: (layers as readonly (readonly string[])[]);
}

// The config's paths made absolute against `root`, or a throw for a config
// that cannot be read.
export function absoluteConfig(
	config: BoundaryConfig,
	options: BoundaryOptions,
	root: string,
): BoundaryCheck {
	const ignored = Object.keys(options).filter((key) => key !== 'root');
	if (ignored.length > 0 || (options.root && config.root)) {
		throw new Error(
			`assertBoundaries: options (${Object.keys(options).join(', ')}) belong to the glob form; with a config object, put root in the config and the surface on each root`,
		);
	}
	if (config.roots.length === 0) {
		throw new Error('assertBoundaries: roots must name at least one folder');
	}
	const abs = (path: string) => resolve(root, path);
	return {
		root,
		roots: config.roots.map((r) => ({ dir: abs(r.dir), surface: r.surface })),
		layers: chainsOf(config.layers).map((chain) => chain.map(abs)),
		aliases: Object.fromEntries(
			Object.entries(config.aliases ?? {}).map(([k, v]) => [k, abs(v)]),
		),
	};
}

// Reads every source file under the roots and the layers of an absolute
// config, and the files matching `glob`.
export async function readSources(
	root: string,
	globs: readonly string[],
): Promise<Record<string, string>> {
	const files: Record<string, string> = {};
	for (const glob of globs) {
		for await (const path of new Glob(glob).scan({ cwd: root })) {
			const absolute = resolve(root, path);
			files[absolute] ??= await Bun.file(absolute).text();
		}
	}
	return files;
}

// The globs reading a config: its roots and layer folders.
export function globsOf(config: BoundaryConfig): string[] {
	const dirs = new Set([
		...config.roots.map((r) => r.dir),
		...chainsOf(config.layers).flat(),
	]);
	return [...dirs].map((dir) => `${dir.replace(/\/$/, '')}/${SOURCES}`);
}
