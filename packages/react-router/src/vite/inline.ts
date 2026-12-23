import { fileURLToPath } from 'node:url';

/**
 * The subpaths Vite must load itself, never leave external, so that their
 * imports resolve as the app's own do.
 *
 * `/entry` renders `ServerRouter`, and the root's `<Links>` and `<Scripts>`
 * read the context it provides: both must be the same `react-router` copy,
 * and the build bundles the app's, even when the app lists this package in
 * `ssr.external` (a linked workspace does). `/document` goes with it, so
 * that `DocumentNonce` and `useNonce()` are one context in one graph.
 *
 * `/clavix/react` renders `@softistx/material`, which reads contexts the
 * app's providers fill. An app inlines material in dev (`ssr.noExternal`),
 * and an external subpath would import a second copy, with its defaults: a
 * hydration mismatch.
 *
 * A new subpath that imports material, or creates a React context, goes
 * here: `inline.spec.ts` fails until it does. An installed package is not
 * concerned in the build: `resolve.noExternal: true` bundles it whole. In
 * dev, `inlineAliases` does it.
 */
const INLINED = new Set([
	'@softistx/alxia-react-router/entry',
	'@softistx/alxia-react-router/document',
	'@softistx/alxia-react-router/clavix/react',
]);

/**
 * What `alxia()` adds to the config under `serve`: an alias of each inlined
 * subpath to itself. Vite externalises an ssr dependency early, before any
 * plugin's `resolveId`, unless the specifier matches an alias; with the
 * alias the `resolveId` above runs in dev too, and these subpaths import what
 * the app imports, not a second copy from `node_modules`.
 */
export function inlineAliases() {
	return {
		resolve: {
			alias: [...INLINED].map((id) => ({ find: id, replacement: id })),
		},
	};
}

/** The file of a subpath that must not be external, as an absolute path. */
export function inlinedFile(id: string): string | undefined {
	if (!INLINED.has(id)) return undefined;
	try {
		return fileURLToPath(import.meta.resolve(id));
	} catch {
		return undefined;
	}
}
