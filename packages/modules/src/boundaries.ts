import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { Glob } from 'bun';
import type { Module } from './module';

export interface BoundaryViolation {
	file: string;
	imported: string;
	rule: string;
}

export interface BoundaryOptions {
	// The folder `srcGlob` is relative to. Default: the working directory.
	root?: string;
	// The folder holding one folder per module, relative to `root`. Default:
	// the glob's literal prefix (`src/modules/` for `src/modules/**/*.ts`).
	modulesDir?: string;
	// The one file (or folder) of a module another may import, without
	// extension. Default: `public`.
	surface?: string;
}

// One folder holding one folder per module, with the one file (or folder),
// without extension, another module may import from it.
export interface BoundaryRoot {
	dir: string;
	// Default: `public`.
	surface?: string | undefined;
}

// The several-roots form. Paths are relative to `root` (default: the working
// directory).
export interface BoundaryConfig {
	root?: string;
	// Checked as the single-root form is: a module reaches another only through
	// that root's surface and its `dependsOn`.
	roots: readonly BoundaryRoot[];
	// Ordered folders, lowest layer first (or several such lists): a file of a
	// layer may not import a file of a layer after it.
	layers?: readonly string[] | readonly (readonly string[])[];
	// Import prefixes and the folder they stand for: `{ '@/': 'src/' }`.
	aliases?: Readonly<Record<string, string>>;
}

// Import specifiers of a source text, type-only imports and re-exports
// included (they couple the files too).
export function importsOf(text: string): string[] {
	const found = new Set<string>();
	const patterns = [
		/\b(?:import|export)\b[^;'"]*?\bfrom\s*["']([^"']+)["']/g,
		/\bimport\s*["']([^"']+)["']/g,
		/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
	];
	for (const pattern of patterns) {
		for (const match of text.matchAll(pattern)) found.add(match[1] as string);
	}
	return [...found];
}

function prefixOf(srcGlob: string): string {
	const cut = srcGlob.search(/[*?[{]/);
	const literal = cut === -1 ? srcGlob : srcGlob.slice(0, cut);
	return literal.endsWith('/')
		? literal
		: literal.slice(0, literal.lastIndexOf('/') + 1);
}

// The same options for `boundaryViolations`, with absolute paths (`root` only
// shortens the layer names in the messages).
export interface BoundaryCheck {
	roots: readonly BoundaryRoot[];
	layers?: readonly string[] | readonly (readonly string[])[];
	aliases?: Readonly<Record<string, string>>;
	root?: string;
}

const inside = (dir: string, path: string) => {
	const rest = relative(dir, path);
	return rest !== '' ? !rest.startsWith('..') && !isAbsolute(rest) : true;
};

// The folder of the longest match among `dirs` holding `path`.
function deepest(dirs: readonly string[], path: string): string | undefined {
	let best: string | undefined;
	for (const dir of dirs) {
		if (inside(dir, path) && (!best || dir.length > best.length)) best = dir;
	}
	return best;
}

// The violations in `files` (absolute path to source text): a file of a
// module that imports another module's file other than its surface, or that
// imports its surface without naming it in `dependsOn`; with `layers`, a file
// that imports a layer above its own. Files outside a registered module's
// folder are infrastructure and are not module-checked; spec files are
// skipped. Relative imports are followed, and `aliases` prefixes.
export function boundaryViolations(
	files: Record<string, string>,
	registry: readonly Module[],
	options:
		| (Required<Pick<BoundaryOptions, 'surface'>> & { modulesRoot: string })
		| BoundaryCheck,
): BoundaryViolation[] {
	const check: BoundaryCheck =
		'roots' in options
			? options
			: { roots: [{ dir: options.modulesRoot, surface: options.surface }] };
	const names = new Set(registry.map((module) => module.name));
	const dependsOn = new Map(
		registry.map((module) => [module.name, module.dependsOn ?? []] as const),
	);
	const roots = check.roots.map((r) => ({
		dir: resolve(r.dir),
		surface: r.surface ?? 'public',
	}));
	const aliases = Object.entries(check.aliases ?? {}).sort(
		(a, b) => b[0].length - a[0].length,
	);
	const chains = (
		typeof check.layers?.[0] === 'string'
			? [check.layers]
			: (check.layers ?? [])
	) as string[][];
	const label = (dir: string) => (check.root ? relative(check.root, dir) : dir);
	const moduleOf = (path: string) => {
		const dir = deepest(
			roots.map((r) => r.dir),
			path,
		);
		const root = roots.find((r) => r.dir === dir);
		if (!root) return undefined;
		const [first] = relative(root.dir, path).split('/');
		return first && names.has(first) ? { name: first, root } : undefined;
	};
	const resolveSpecifier = (file: string, specifier: string) => {
		if (specifier.startsWith('.')) return resolve(dirname(file), specifier);
		for (const [prefix, folder] of aliases) {
			if (specifier.startsWith(prefix)) {
				return resolve(folder, specifier.slice(prefix.length));
			}
		}
		return undefined;
	};
	const found: BoundaryViolation[] = [];
	for (const [file, text] of Object.entries(files)) {
		if (/\.(spec|test)\.[cm]?[jt]sx?$/.test(file)) continue;
		const from = moduleOf(file);
		for (const specifier of importsOf(text)) {
			const target = resolveSpecifier(file, specifier);
			if (!target) continue;
			let layered = false;
			for (const chain of chains) {
				const dirs = chain.map((dir) => resolve(dir));
				const own = deepest(dirs, file);
				const other = deepest(dirs, target);
				if (own && other && dirs.indexOf(other) > dirs.indexOf(own)) {
					found.push({
						file,
						imported: specifier,
						rule: `layer "${label(own)}" may not import layer "${label(other)}"`,
					});
					layered = true;
					break;
				}
			}
			const to = moduleOf(target);
			if (
				layered ||
				!from ||
				!to ||
				(to.name === from.name && to.root === from.root)
			)
				continue;
			const rest = relative(resolve(to.root.dir, to.name), target);
			const surface = to.root.surface;
			if (
				rest !== '' &&
				rest !== surface &&
				rest !== `${surface}.ts` &&
				rest !== `${surface}/index`
			) {
				found.push({
					file,
					imported: specifier,
					rule: `only via ${surface}.ts`,
				});
			} else if (!dependsOn.get(from.name)?.includes(to.name)) {
				found.push({ file, imported: specifier, rule: 'not in dependsOn' });
			}
		}
	}
	return found;
}

// A test helper: reads the files `srcGlob` (or the roots and layers of a
// `BoundaryConfig`) matches and throws an `Error` listing every violation,
// each with its file, its import and the rule it breaks. Call it from a spec
// of the application.
export async function assertBoundaries(
	registry: readonly Module[],
	srcGlob: string | BoundaryConfig,
	options: BoundaryOptions = {},
): Promise<void> {
	const config = typeof srcGlob === 'string' ? undefined : srcGlob;
	const root = resolve((config?.root ?? options.root) || process.cwd());
	const files: Record<string, string> = {};
	const read = async (glob: string) => {
		for await (const path of new Glob(glob).scan({ cwd: root })) {
			const absolute = resolve(root, path);
			files[absolute] ??= await Bun.file(absolute).text();
		}
	};
	let check: BoundaryCheck;
	if (config) {
		const abs = (path: string) => resolve(root, path);
		const layers = config.layers ?? [];
		const flat = (
			typeof layers[0] === 'string' ? layers : layers.flat()
		) as string[];
		const dirs = new Set([...config.roots.map((r) => r.dir), ...flat]);
		for (const dir of dirs)
			await read(`${dir.replace(/\/$/, '')}/**/*.{ts,tsx}`);
		check = {
			root,
			roots: config.roots.map((r) => ({ dir: abs(r.dir), surface: r.surface })),
			layers: (typeof layers[0] === 'string'
				? (layers as string[]).map(abs)
				: (layers as string[][]).map((chain) => chain.map(abs))) as string[],
			aliases: Object.fromEntries(
				Object.entries(config.aliases ?? {}).map(([k, v]) => [k, abs(v)]),
			),
		};
	} else {
		await read(srcGlob as string);
		check = {
			roots: [
				{
					dir: resolve(root, options.modulesDir ?? prefixOf(srcGlob as string)),
					surface: options.surface ?? 'public',
				},
			],
		};
	}
	const found = boundaryViolations(files, registry, check);
	if (found.length > 0) {
		const lines = found.map(
			(v) => `  ${relative(root, v.file)} imports "${v.imported}": ${v.rule}`,
		);
		throw new Error(`module boundaries broken:\n${lines.join('\n')}`);
	}
}
