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
};

/**
 * The sources of `template` written with `auth`: `--auth clavix` adds the
 * shared layer of the host's kind (`layers/clavix-api` for an API,
 * `layers/clavix-bff` for a React Router BFF), then the host's own wiring
 * over it.
 */
export function sourcesOf(template: Template, auth: Auth = 'none'): string[] {
	const base = [...SOURCES[template]];
	if (auth === 'none') return base;
	const layer = template === 'react-router' ? 'clavix-bff' : 'clavix-api';
	return [...base, `layers/${layer}`, `${template}-clavix`];
}

/** The file a source adds fields to the root manifest with; never copied. */
export const MANIFEST_MERGE = 'package.merge.json';

/** A manifest a template stores, and the path it is written at. */
const isManifest = (path: string) =>
	path === 'package.json' || path.endsWith('/package.json');

/** Resolves every `workspace:` range of `manifest`, which a project could not install. */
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

/** `dir`'s files by the path they are written at, its overrides apart. */
async function readSource(dir: string): Promise<{
	files: Map<string, string>;
	overrides: string[];
	merge: Manifest | undefined;
}> {
	const files = new Map<string, string>();
	let overrides: string[] = [];
	let merge: Manifest | undefined;
	for await (const path of new Bun.Glob('**').scan({ cwd: dir, dot: true })) {
		// A Finder file in a local checkout is not the template's.
		if (path.endsWith('.DS_Store')) continue;
		if (path === MANIFEST_MERGE) {
			merge = await Bun.file(join(dir, path)).json();
			continue;
		}
		if (path === OVERRIDES) {
			const declared: unknown = await Bun.file(join(dir, path)).json();
			if (
				!Array.isArray(declared) ||
				!declared.every((item) => typeof item === 'string')
			) {
				throw new Error(
					`${join(dir, path)} must be a JSON array of paths, as the files are stored`,
				);
			}
			// Declared by stored name (`gitignore`), compared by written name.
			overrides = declared.map((item) => RENAMED[item] ?? item);
			continue;
		}
		files.set(RENAMED[path] ?? path, join(dir, path));
	}
	return { files, overrides, merge };
}

/**
 * `template`, from `root`: its root manifest, named `name` with alxia's
 * packages at `alxia`'s ranges, the other manifests it holds (`packages`, by
 * path, their versions resolved the same way), and every other file, by the
 * path it is written at. The sources of `template` are laid down in order;
 * see `SOURCES`.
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
	const merged = new Map<string, string>();
	const merges: Manifest[] = [];
	for (const source of sources ?? sourcesOf(template, auth)) {
		const dir = join(root, source);
		const { files, overrides, merge } = await readSource(dir);
		if (merge !== undefined) merges.push(merge);
		for (const path of overrides) {
			if (!merged.has(path)) {
				throw new Error(
					`the ${template} template's ${source} overrides ${path}, which no earlier source stores`,
				);
			}
		}
		for (const [path, file] of files) {
			if (merged.has(path) && !overrides.includes(path)) {
				throw new Error(
					`the ${template} template's ${source} stores ${path}, which an earlier source already stores: declare it in ${source}/${OVERRIDES} to replace it`,
				);
			}
			merged.set(path, file);
		}
	}
	const rootFile = merged.get('package.json');
	if (rootFile === undefined) {
		throw new Error(`the ${template} template stores no package.json`);
	}
	const stored: Manifest = await Bun.file(rootFile).json();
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
	const placeholder = typeof stored['name'] === 'string' ? stored['name'] : '';
	const manifest = resolve({ ...stored, name }, alxia);
	const packages: Record<string, Manifest> = {};
	const files: Record<string, Blob> = {};
	for (const [path, source] of merged) {
		const file = Bun.file(source);
		const named = placeholder ? await withName(file, placeholder, name) : file;
		if (path === 'package.json') continue;
		if (isManifest(path)) {
			packages[path] = resolve(JSON.parse(await named.text()), alxia);
		} else files[path] = named;
	}
	// Sibling workspace: ranges in a nested manifest are slice S4's (#1111).
	// A range only the workspace resolves would make the project uninstallable.
	for (const [path, m] of [
		['package.json', manifest],
		...Object.entries(packages),
	] as const) {
		const left = JSON.stringify(m).match(/"([^"]+)":"workspace:/);
		if (left) {
			throw new Error(
				`the ${template} template names ${left[1]} at workspace:${path === 'package.json' ? '' : ` in ${path}`}, which this @softistx/alxia-create has no version for`,
			);
		}
	}
	return { manifest, packages, files };
}
