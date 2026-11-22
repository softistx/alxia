import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, dirname, join, resolve, sep } from 'node:path';
import type { PrecacheEntry, PrecacheRoutes } from '../model/precache-list';
import {
	OFFLINE_URL,
	SERVICE_WORKER_URL,
	type WorkerContract,
} from '../model/worker-contract';
import { PRECACHE_DEFINE } from '../worker/injected';
import { browserManifestFile, revisionOf, workerPrecache } from './precache';

/** The default cap on the precache: 4 MiB before compression. */
const MAX_PRECACHE_BYTES = 4 * 1024 * 1024;

export interface BuildWorkerOptions {
	/**
	 * The worker's source, relative to `root`: `app/service-worker.ts`. Named
	 * `file`, not `entry`: `reveal` reads `alxia({ entry })`.
	 */
	file: string;
	/** `process.cwd()` by default. */
	root?: string;
	/** The client build, relative to `root`: `build/client` by default. */
	client?: string;
	/** Where the worker is written and which offline page is precached. */
	contract?: Pick<WorkerContract, 'serviceWorkerUrl' | 'offlineUrl'>;
	/** Precache the offline page, which must then exist. `true` by default. */
	offline?: boolean;
	/** More files of `assets/` to precache, such as fonts: the app's regex. */
	precacheAssets?: RegExp;
	/**
	 * Which routes' code the worker precaches: `"shell"` (the default: the
	 * client entry with its imports and CSS, and the root route's CSS),
	 * `"root"` (and the root route's code), `"all"` (every route, about 10 MB
	 * for a real app), a RegExp or a `(routeId) => boolean` over the route ids,
	 * which adds the matching routes to the root. The other routes are cached
	 * when visited.
	 */
	precacheRoutes?: PrecacheRoutes;
	/**
	 * Other files of the client build to precache, root-relative and revisioned
	 * by their content: the manifest's icons, say (`/pwa-192x192.png`).
	 */
	precacheFiles?: readonly string[];
	/**
	 * The most the precache may weigh, before compression, in bytes: the build
	 * fails past it. 4 MiB by default.
	 */
	maxPrecacheBytes?: number;
	/** `true` by default. */
	minify?: boolean;
}

export interface WorkerBuild {
	/** The absolute path of the worker written. */
	file: string;
	precache: PrecacheEntry[];
	/** The precached files' size, before compression. */
	precacheBytes: number;
	/** The worker's own size. */
	bytes: number;
}

/** Not `requireBun` of `vite/`: `/pwa/build` imports Node's built-ins only. */
export function assertBun(
	onBun = (globalThis as { Bun?: unknown }).Bun !== undefined,
): void {
	if (onBun) return;
	throw new Error(
		'buildWorker() runs on Bun: it is running on Node. Run it with bun, or run react-router build with bun --bun.',
	);
}

/**
 * The file a root-relative URL names inside `client`. It fails closed: a URL
 * that is absolute, protocol-relative, not rooted at `/`, or that resolves to
 * `client` itself or outside it, is refused.
 */
function urlInClient(client: string, url: string): string {
	const path = join(client, url);
	if (
		!url.startsWith('/') ||
		/^[a-z][a-z0-9+.-]*:|^\/\//i.test(url) ||
		!path.startsWith(client + sep) ||
		path.endsWith(sep)
	) {
		throw new Error(`buildWorker(): ${url} is outside ${client}.`);
	}
	return path;
}

/**
 * Bundles the worker (Workbox included) into the client build, after
 * `react-router build`, with the precache list written in: the offline page
 * by its content, the routes' code (`precacheRoutes`) and `precacheAssets`. A new build
 * changes the list, so the worker's bytes, so the browser installs it.
 * Runs on Bun; the only imports of this module are Node's built-ins.
 */
export async function buildWorker(
	options: BuildWorkerOptions,
): Promise<WorkerBuild> {
	assertBun();
	const root = resolve(options.root ?? process.cwd());
	const client = resolve(root, options.client ?? 'build/client');
	const source = resolve(root, options.file);
	const workerUrl = options.contract?.serviceWorkerUrl ?? SERVICE_WORKER_URL;
	const offlineUrl = options.contract?.offlineUrl ?? OFFLINE_URL;
	if (!existsSync(source)) {
		throw new Error(`buildWorker(): ${options.file} does not exist.`);
	}
	const assets = join(client, 'assets');
	const files = await readdir(assets).catch(() => []);
	const manifest = browserManifestFile(files);
	let offline: PrecacheEntry | undefined;
	if (options.offline !== false) {
		const page = urlInClient(client, offlineUrl);
		if (!existsSync(page)) {
			throw new Error(
				`buildWorker(): ${options.client ?? 'build/client'}${offlineUrl} does not exist. Add public${offlineUrl}, or pass offline: false (\`worker: { offline: false }\` in alxia()), or pass the app's contract (\`worker: { contract }\` in alxia()).`,
			);
		}
		offline = { url: offlineUrl, revision: revisionOf(await readFile(page)) };
	}
	const extra: PrecacheEntry[] = [];
	for (const url of options.precacheFiles ?? []) {
		const path = urlInClient(client, url);
		if (!existsSync(path)) {
			throw new Error(
				`buildWorker(): precacheFiles names ${url}, which does not exist in ${options.client ?? 'build/client'}.`,
			);
		}
		extra.push({ url, revision: revisionOf(await readFile(path)) });
	}
	const precache = workerPrecache({
		manifestSource: await readFile(join(assets, manifest), 'utf8'),
		assetFiles: files,
		offline,
		include: options.precacheAssets,
		files: extra,
		routes: options.precacheRoutes,
	});
	let precacheBytes = 0;
	for (const { url } of precache) {
		precacheBytes += (await stat(join(client, url))).size;
	}
	const cap = options.maxPrecacheBytes ?? MAX_PRECACHE_BYTES;
	if (precacheBytes > cap) {
		throw new Error(
			`buildWorker(): the precache is ${precache.length} files, ${(precacheBytes / 1048576).toFixed(2)} MB, past the ${(cap / 1048576).toFixed(2)} MB cap. A worker precaches the app shell; other chunks load and cache on first use. Trim precacheAssets, precacheFiles or precacheRoutes, or raise maxPrecacheBytes.`,
		);
	}
	const out = urlInClient(client, workerUrl);
	const result = await Bun.build({
		entrypoints: [source],
		outdir: dirname(out),
		naming: basename(out),
		target: 'browser',
		format: 'iife',
		minify: options.minify ?? true,
		define: {
			// Workbox's production build: no logging, no dev assertions.
			'process.env.NODE_ENV': '"production"',
			[PRECACHE_DEFINE]: JSON.stringify(precache),
		},
	}).catch((error: unknown) => {
		const detail =
			error instanceof AggregateError
				? error.errors.map(String).join('\n')
				: String(error);
		throw new Error(`buildWorker(): Bun.build failed:\n${detail}`);
	});
	if (!result.success) {
		throw new Error(
			`buildWorker(): Bun.build failed:\n${result.logs.map(String).join('\n')}`,
		);
	}
	return {
		file: out,
		precache,
		precacheBytes,
		bytes: (await stat(out)).size,
	};
}
