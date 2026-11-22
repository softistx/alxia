/**
 * What the service worker precaches, read from a build: by default the app
 * shell only (the manifest, the client entry with its imports and CSS, and
 * the root route's CSS). Every route's code (`routes: 'all'`) is about 10 MB
 * for a real app, and the worker stays "installing" for 15 to 30 seconds. Only
 * hashed `/assets/` files, never a directory: a new build names new files, so
 * each precaches under its own URL, revision `null`. Everything else is
 * stored by the cache-first route the first time it loads.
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
 * Which routes' code the list holds: `"shell"` (the default: the root
 * route's CSS only), `"root"` (the root route's module, imports and CSS),
 * `"all"`, a RegExp or a predicate over the route ids of `app/routes.ts`
 * (`root`, `routes/items`, …; they add the matching routes to the root
 * route). The client entry and its imports are always kept.
 */
export type PrecacheRoutes =
	| 'shell'
	| 'all'
	| 'root'
	| RegExp
	| ((routeId: string) => boolean);

function keepsRoute(routes: PrecacheRoutes, id: string): boolean {
	if (id === 'root' || routes === 'all') return true;
	if (routes === 'root' || routes === 'shell') return false;
	if (typeof routes === 'function') return routes(id);
	routes.lastIndex = 0; // a /g or /y regex remembers its last match
	return routes.test(id);
}

/**
 * The hashed scripts and stylesheets the routes need, the manifest's own file
 * first. `routes` narrows which routes' code is kept (the shell by default).
 */
export function precacheList(
	manifest: BrowserManifest,
	routes: PrecacheRoutes = 'shell',
): PrecacheEntry[] {
	const urls = new Set<string>([manifest.url]);
	const parts: ManifestModule[] = Object.entries(manifest.routes)
		.filter(([id]) => keepsRoute(routes, id))
		.map(([id, part]) =>
			// The shell takes the root route's stylesheets, not its code.
			routes === 'shell' && id === 'root' ? { css: part.css ?? [] } : part,
		);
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
		.filter((url) => !url.endsWith('/') && HASHED_ASSET.test(url))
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
			if (file.endsWith('/')) return false; // a directory is no file to fetch
			include.lastIndex = 0; // a /g or /y regex remembers its last match
			return include.test(file);
		})
		.sort()
		.map((file) => ({ url: `${base}${file}`, revision: null }));
}
