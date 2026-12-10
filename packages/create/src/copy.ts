/**
 * Copies a template stored under `templates/<template>/`: `minimal`, `api`
 * and `graphql`, alxia's own, and the `react-router` one, React Router's official scaffold
 * with the layer `examples/react-router` adds on top. The files are copied
 * as they are, but for the project's name in place of the template's own
 * (`my-api`, `my-app`, …) wherever a text file names it, as the README's
 * `docker build -t` does; `package.json` is rewritten, with that name and
 * alxia's versions in place of `workspace:^`.
 */
import { fileURLToPath } from 'node:url';
import type { Auth, Template, Tenancy } from './args';
import { layDown } from './copy-lay-down';
import { isManifest, mergeFields, resolve } from './copy-manifest';
import { MANIFEST_MERGE, OVERRIDES, REMOVES, RENAMED } from './copy-source';
import type { Manifest } from './registry';
import type { AlxiaPackage } from './versions';

export { MANIFEST_MERGE, OVERRIDES, REMOVES, RENAMED };

/**
 * Where the templates are, beside `src/` here and beside `dist/` published:
 * this module is bundled into `dist/index.js`, as `versions.ts` reads
 * `../package.json`.
 */
export const TEMPLATES = fileURLToPath(
	new URL('../templates', import.meta.url),
);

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
 * What `--tenancy multi` adds to the `product` template, over its own layers:
 * organisations and tenant-scoped notes in the API, routes under
 * `/organisations/:organisationId` with the picker and the switcher in the UI,
 * and the root's own notes.
 */
export const MULTI_TENANT_SOURCES: readonly string[] = [
	'layers/product-api-multi:apps/api',
	'layers/product-ui-multi:apps/ui',
	'layers/product-multi',
];

/**
 * The sources of `template` written with `auth`: `--auth clavix` adds the
 * shared layer of the host's kind (`layers/clavix-api` for an API,
 * `layers/clavix-bff` for a React Router BFF), then the host's own wiring
 * over it.
 */
export function sourcesOf(
	template: Template,
	auth: Auth = 'none',
	tenancy: Tenancy = 'single',
): string[] {
	const base = [...SOURCES[template]];
	// `--tenancy multi` lays its layers over the single-tenant product.
	if (template === 'product' && tenancy === 'multi') {
		return [...base, ...MULTI_TENANT_SOURCES];
	}
	// The product has Clavix built in: its sources already hold the layers.
	if (auth === 'none' || template === 'product') return base;
	const layer = template === 'react-router' ? 'clavix-bff' : 'clavix-api';
	return [...base, `layers/${layer}`, `${template}-clavix`];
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
	tenancy: Tenancy = 'single',
): Promise<{
	manifest: Manifest;
	packages: Record<string, Manifest>;
	files: Record<string, Blob>;
}> {
	const { merged, merges } = await layDown(
		template,
		sources ?? sourcesOf(template, auth, tenancy),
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
