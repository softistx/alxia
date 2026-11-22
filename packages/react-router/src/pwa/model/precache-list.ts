/**
 * What the service worker precaches, read from a build: every script and
 * stylesheet React Router's manifest names (the client entry and each
 * route's module, imports and CSS), and the manifest itself, so a client
 * navigation offline to a route never visited still finds its code. Only
 * hashed `/assets/` files: a new build names new files, so each precaches
 * under its own URL, revision `null`. Chunks only a component loads on
 * demand stay out: a cache-first route stores them the first time they load.
 *
 * Dependency-free: a build script runs it at build time.
 */

/** A route or the entry, as `window.__reactRouterManifest` lists it. */
type ManifestModule = { module?: string; imports?: string[]; css?: string[] };

/** The parts of React Router's browser manifest the list reads. */
export type BrowserManifest = {
	url: string;
	entry: ManifestModule;
	routes: Record<string, ManifestModule>;
};

/** A Workbox precache entry: a hashed URL needs no revision. */
export type PrecacheEntry = { url: string; revision: string | null };

/** A Vite-hashed file under `/assets/`: `name-<8 hash chars>.js|css`. */
const HASHED_ASSET = /^\/assets\/[^/]+-[\w-]{8}\.(?:js|css)$/;

/** Reads `window.__reactRouterManifest={…};` (build/client/assets/manifest-*.js). */
export function parseBrowserManifest(source: string): BrowserManifest {
	const start = source.indexOf('{');
	const end = source.lastIndexOf('}');
	if (start < 0 || end < start) {
		throw new Error(
			"parseBrowserManifest(): not React Router's browser manifest (build/client/assets/manifest-*.js).",
		);
	}
	return JSON.parse(source.slice(start, end + 1)) as BrowserManifest;
}

/**
 * Which routes' code the list holds: `"all"` (the default), `"root"` (the
 * root route alone), a RegExp or a predicate over the route ids of
 * `app/routes.ts` (`root`, `routes/items`, …). The client entry, its imports
 * and the `root` route are always kept, since every page renders inside them.
 */
export type PrecacheRoutes =
	| 'all'
	| 'root'
	| RegExp
	| ((routeId: string) => boolean);

function keepsRoute(routes: PrecacheRoutes, id: string): boolean {
	if (id === 'root' || routes === 'all') return true;
	if (routes === 'root') return false;
	if (typeof routes === 'function') return routes(id);
	routes.lastIndex = 0; // a /g or /y regex remembers its last match
	return routes.test(id);
}

/**
 * The hashed scripts and stylesheets the routes need, the manifest's own file
 * first. `routes` narrows which routes' code is kept (all of them by default).
 */
export function precacheList(
	manifest: BrowserManifest,
	routes: PrecacheRoutes = 'all',
): PrecacheEntry[] {
	const urls = new Set<string>([manifest.url]);
	const parts = Object.entries(manifest.routes)
		.filter(([id]) => keepsRoute(routes, id))
		.map(([, part]) => part);
	for (const part of [manifest.entry, ...parts]) {
		for (const url of [
			...(part.module ? [part.module] : []),
			...(part.imports ?? []),
			...(part.css ?? []),
		]) {
			urls.add(url);
		}
	}
	return [...urls]
		.filter((url) => HASHED_ASSET.test(url))
		.map((url) => ({ url, revision: null }));
}

/**
 * The precache entries of the files among `assetFiles` (the names in
 * build/client/assets) that `include` matches, sorted, under `base`: fonts
 * an app keeps offline, say. The regex is the app's.
 */
export function assetPrecache(
	assetFiles: readonly string[],
	include: RegExp,
	base = '/assets/',
): PrecacheEntry[] {
	return assetFiles
		.filter((file) => {
			include.lastIndex = 0; // a /g or /y regex remembers its last match
			return include.test(file);
		})
		.sort()
		.map((file) => ({ url: `${base}${file}`, revision: null }));
}
