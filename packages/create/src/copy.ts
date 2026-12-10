/**
 * Copies a template stored under `templates/<template>/`: `minimal`, `api`
 * and `graphql`, alxia's own, and the `react-router` one, React Router's official scaffold
 * with the layer `examples/react-router` adds on top. The files are copied
 * as they are, but for the project's name in place of the template's own
 * (`my-api`, `my-app`, …) wherever a text file names it, as the README's
 * `docker build -t` does; `package.json` is rewritten, with that name and
 * alxia's versions in place of `workspace:^`.
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Auth, Template } from './args';
import type { Manifest } from './registry';
import type { AlxiaPackage } from './versions';

/**
 * Where the templates are, beside `src/` here and beside `dist/` published:
 * this module is bundled into `dist/index.js`, as `versions.ts` reads
 * `../package.json`.
 */
export const TEMPLATES = fileURLToPath(
	new URL('../templates', import.meta.url),
);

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

/**
 * `file` with `name` for every whole-word `placeholder` in it, or `file`
 * itself when it names none or is not UTF-8 text, as an icon.
 */
export async function withName(
	file: Blob,
	placeholder: string,
	name: string,
): Promise<Blob> {
	let text: string;
	try {
		text = new TextDecoder('utf-8', { fatal: true }).decode(await file.bytes());
	} catch {
		return file;
	}
	const escaped = placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const word = new RegExp(`(?<![\\w-])${escaped}(?![\\w-])`, 'g');
	const named = text.replace(word, () => name);
	return named === text ? file : new Blob([named]);
}

/** The file a source directory declares the files it replaces in; never copied. */
export const OVERRIDES = 'overrides.json';

/**
 * The file a source directory declares the files of an earlier source it
 * drops in (a Dockerfile the repository's root holds once for every app);
 * never copied. A JSON array of paths as they are stored, each of which an
 * earlier source must store.
 */
export const REMOVES = 'removes.json';

/**
 * The source directories of each template under `templates/`, in the order
 * they are laid down: the base first, then its layers, then the host wiring.
 * A later source may replace a file an earlier one wrote only by naming it
 * in its own `overrides.json` (a JSON array of paths as they are stored); any
 * other collision is an error.
 */
export const SOURCES: Readonly<Record<Template, readonly string[]>> = {
	minimal: ['minimal'],
	api: ['api'],
	graphql: ['graphql'],
	'react-router': ['react-router'],
	// One repository, two apps: each base laid under its `apps/` folder (a
	// source written `dir:prefix`), the root's own files first.
	product: [
		'product',
		'graphql:apps/api',
		'layers/clavix-api:apps/api',
		'graphql-clavix:apps/api',
		'layers/product-api:apps/api',
		'react-router:apps/ui',
		'layers/clavix-bff:apps/ui',
		'layers/product-ui:apps/ui',
	],
};

/**
 * The sources of `template` written with `auth`: `--auth clavix` adds the
 * shared layer of the host's kind (`layers/clavix-api` for an API,
 * `layers/clavix-bff` for a React Router BFF), then the host's own wiring
 * over it.
 */
export function sourcesOf(template: Template, auth: Auth = 'none'): string[] {
	const base = [...SOURCES[template]];
	// The product has Clavix built in: its sources already hold the layers.
	if (auth === 'none' || template === 'product') return base;
	const layer = template === 'react-router' ? 'clavix-bff' : 'clavix-api';
	return [...base, `layers/${layer}`, `${template}-clavix`];
}

/** The file a source adds fields to a manifest with, beside it; never copied. */
export const MANIFEST_MERGE = 'package.merge.json';

/** A manifest a template stores, and the path it is written at. */
const isManifest = (path: string) =>
	path === 'package.json' || path.endsWith('/package.json');

/** `path` under the folder a source is laid at (`''` for the project's root). */
const under = (prefix: string, path: string) =>
	prefix === '' ? path : `${prefix}/${path}`;

/** A source written `dir` or `dir:prefix`: where it is stored, and the folder it is laid at. */
function parseSource(spec: string): { dir: string; prefix: string } {
	const at = spec.indexOf(':');
	return at < 0
		? { dir: spec, prefix: '' }
		: { dir: spec.slice(0, at), prefix: spec.slice(at + 1) };
}

/**
 * Resolves every `workspace:` range of `manifest` a project could not
 * install: alxia's packages take their built range; a range naming one of
 * the project's own `siblings` stays, bun resolves it in the workspace.
 */
function resolve(
	manifest: Manifest,
	alxia: Record<AlxiaPackage, string>,
): Manifest {
	const resolved: Manifest = { ...manifest };
	for (const field of ['dependencies', 'devDependencies'] as const) {
		const deps = manifest[field];
		if (deps === undefined) continue;
		resolved[field] = Object.fromEntries(
			Object.entries(deps).map(([pkg, range]) => [
				pkg,
				Object.hasOwn(alxia, pkg) ? alxia[pkg as AlxiaPackage] : range,
			]),
		);
	}
	return resolved;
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
async function readSource(dir: string, prefix: string): Promise<Source> {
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

/** The files of `template`'s sources laid down in order, and the manifest fields each adds. */
async function layDown(
	template: Template,
	sources: readonly string[],
	root: string,
): Promise<{ merged: Map<string, string>; merges: Map<string, Manifest[]> }> {
	const merged = new Map<string, string>();
	const merges = new Map<string, Manifest[]>();
	for (const spec of sources) {
		const { dir, prefix } = parseSource(spec);
		const source = await readSource(join(root, dir), prefix);
		if (source.merge !== undefined) {
			const { path, fields } = source.merge;
			merges.set(path, [...(merges.get(path) ?? []), fields]);
		}
		for (const path of source.removes) {
			if (!merged.delete(path)) {
				throw new Error(
					`the ${template} template's ${spec} removes ${path}, which no earlier source stores`,
				);
			}
		}
		for (const path of source.overrides) {
			if (!merged.has(path)) {
				throw new Error(
					`the ${template} template's ${spec} overrides ${path}, which no earlier source stores`,
				);
			}
		}
		for (const [path, file] of source.files) {
			if (merged.has(path) && !source.overrides.includes(path)) {
				throw new Error(
					`the ${template} template's ${spec} stores ${path}, which an earlier source already stores: declare it in ${spec}/${OVERRIDES} to replace it`,
				);
			}
			merged.set(path, file);
		}
	}
	return { merged, merges };
}

/** `stored` with each of `merges`' fields added: an object field shallow-merged, sorted by key. */
function mergeFields(stored: Manifest, merges: readonly Manifest[]): Manifest {
	for (const merge of merges) {
		for (const [field, value] of Object.entries(merge)) {
			const held = stored[field];
			stored[field] =
				typeof value === 'object' && value !== null && !Array.isArray(value)
					? Object.fromEntries(
							Object.entries({
								...(held as object | undefined),
								...value,
							}).sort(([a], [b]) => a.localeCompare(b)),
						)
					: value;
		}
	}
	return stored;
}

/**
 * `template`, from `root`: its root manifest, named `name` with alxia's
 * packages at `alxia`'s ranges, the other manifests it holds (`packages`, by
 * path, their versions resolved the same way, their names as the root's:
 * `@my-product/api` is `@<name>/api`), and every other file, by the path it
 * is written at. The sources of `template` are laid down in order; see
 * `SOURCES`. A `workspace:` range naming another manifest of the project
 * stays as it is.
 */
export async function copyTemplate(
	template: Template,
	name: string,
	alxia: Record<AlxiaPackage, string>,
	root: string = TEMPLATES,
	sources?: readonly string[],
	auth: Auth = 'none',
): Promise<{
	manifest: Manifest;
	packages: Record<string, Manifest>;
	files: Record<string, Blob>;
}> {
	const { merged, merges } = await layDown(
		template,
		sources ?? sourcesOf(template, auth),
		root,
	);
	const rootFile = merged.get('package.json');
	if (rootFile === undefined) {
		throw new Error(`the ${template} template stores no package.json`);
	}
	for (const path of merges.keys()) {
		if (!merged.has(path)) {
			throw new Error(
				`the ${template} template merges fields into ${path}, which no source stores`,
			);
		}
	}
	const rootStored: Manifest = await Bun.file(rootFile).json();
	const placeholder =
		typeof rootStored['name'] === 'string' ? rootStored['name'] : '';
	const manifests: Record<string, Manifest> = {};
	const files: Record<string, Blob> = {};
	for (const [path, source] of merged) {
		const file = Bun.file(source);
		if (!isManifest(path)) {
			files[path] = placeholder
				? await withName(file, placeholder, name)
				: file;
			continue;
		}
		const stored = mergeFields(await file.json(), merges.get(path) ?? []);
		const text = new Blob([JSON.stringify(stored)]);
		const named = placeholder ? await withName(text, placeholder, name) : text;
		manifests[path] = JSON.parse(await named.text());
	}
	manifests['package.json'] = { ...manifests['package.json'], name };
	const siblings = new Set(
		Object.values(manifests).flatMap((m) =>
			typeof m['name'] === 'string' ? [m['name']] : [],
		),
	);
	const resolved = Object.fromEntries(
		Object.entries(manifests).map(([path, m]) => [path, resolve(m, alxia)]),
	);
	// A range only the workspace resolves, and no sibling of the project
	// provides, would make the project uninstallable.
	for (const [path, m] of Object.entries(resolved)) {
		for (const field of ['dependencies', 'devDependencies'] as const) {
			for (const [pkg, range] of Object.entries(m[field] ?? {})) {
				if (range.startsWith('workspace:') && !siblings.has(pkg)) {
					throw new Error(
						`the ${template} template names ${pkg} at workspace:${path === 'package.json' ? '' : ` in ${path}`}, which this @softistx/alxia-create has no version for`,
					);
				}
			}
		}
	}
	const { 'package.json': manifest, ...packages } = resolved;
	return { manifest: manifest as Manifest, packages, files };
}
