import { relative, resolve } from 'node:path';
import {
	absoluteConfig,
	chainsOf,
	globsOf,
	readSources,
} from './boundaries-config';
import { layerRule } from './boundaries-layers';
import {
	deepest,
	resolveSpecifier,
	sortAliases,
	stripExtension,
} from './boundaries-resolve';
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

// The several-roots form, read as `.ts`, `.tsx`, `.mts`, `.cts`, `.js`,
// `.jsx`, `.mjs` and `.cjs`. Passing it with `BoundaryOptions` throws. Paths are relative to `root` (default: the working
// directory).
export interface BoundaryConfig {
	root?: string;
	// Checked as the single-root form is: a module reaches another only through
	// that root's surface and its `dependsOn`.
	roots: readonly BoundaryRoot[];
	// Ordered folders, lowest layer first (or several such lists): a file of a
	// layer may not import a file of a layer after it.
	layers?: readonly string[] | readonly (readonly string[])[];
	// Import prefixes and the folder they stand for: `{ '@/': 'src/' }`. A
	// prefix matches at a `/` boundary (`@` stands for `@` and `@/x`, never
	// for `@nxgt/x`) and the longest wins. Other bare imports are ignored.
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

type Root = { dir: string; surface: string };

// The rule an import from module `from` to `to` breaks, if any.
function moduleRule(
	from: { name: string; root: Root },
	to: { name: string; root: Root },
	target: string,
	dependsOn: ReadonlyMap<string, readonly string[]>,
): string | undefined {
	if (to.name === from.name && to.root === from.root) return undefined;
	const rest = stripExtension(relative(resolve(to.root.dir, to.name), target));
	const surface = to.root.surface;
	if (rest !== '' && rest !== surface && rest !== `${surface}/index`) {
		return `only via ${surface}.ts`;
	}
	return dependsOn.get(from.name)?.includes(to.name)
		? undefined
		: 'not in dependsOn';
}

// The violations in `files` (absolute path to source text): a file of a
// module that imports another module's file other than its surface, or that
// imports its surface without naming it in `dependsOn`; with `layers`, a file
// that imports a layer above its own (reported beside any module violation of
// the same import). Files outside a registered module's folder are not
// module-checked; spec files are skipped. Relative imports are followed, and
// `aliases` prefixes; a specifier may carry `.js` or `.ts`.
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
	const roots: Root[] = check.roots.map((r) => ({
		dir: resolve(r.dir),
		surface: r.surface ?? 'public',
	}));
	const aliases = sortAliases(check.aliases);
	const chains = chainsOf(check.layers).map((chain) =>
		chain.map((d) => resolve(d)),
	);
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
	const found: BoundaryViolation[] = [];
	for (const [file, text] of Object.entries(files)) {
		if (/\.(spec|test)\.[cm]?[jt]sx?$/.test(file)) continue;
		const from = moduleOf(file);
		for (const imported of importsOf(text)) {
			const target = resolveSpecifier(file, imported, aliases);
			if (!target) continue;
			const to = moduleOf(target);
			const rules = [
				layerRule(chains, file, target, check.root),
				from && to ? moduleRule(from, to, target, dependsOn) : undefined,
			];
			for (const rule of rules) if (rule) found.push({ file, imported, rule });
		}
	}
	return found;
}

// A test helper: reads the files `srcGlob` (or the roots and layers of a
// `BoundaryConfig`) matches and throws an `Error` listing every violation as
// `<file> imports "<specifier>": <rule>`. Call it from a spec of the
// application.
export async function assertBoundaries(
	registry: readonly Module[],
	srcGlob: string | BoundaryConfig,
	options: BoundaryOptions = {},
): Promise<void> {
	const config = typeof srcGlob === 'string' ? undefined : srcGlob;
	const root = resolve((config?.root ?? options.root) || process.cwd());
	let check: BoundaryCheck;
	let files: Record<string, string>;
	if (config) {
		check = absoluteConfig(config, options, root);
		files = await readSources(root, globsOf(config));
	} else {
		const glob = srcGlob as string;
		check = {
			roots: [
				{
					dir: resolve(root, options.modulesDir ?? prefixOf(glob)),
					surface: options.surface ?? 'public',
				},
			],
		};
		files = await readSources(root, [glob]);
	}
	const found = boundaryViolations(files, registry, check);
	if (found.length > 0) {
		const lines = found.map(
			(v) => `  ${relative(root, v.file)} imports "${v.imported}": ${v.rule}`,
		);
		throw new Error(`module boundaries broken:\n${lines.join('\n')}`);
	}
}
