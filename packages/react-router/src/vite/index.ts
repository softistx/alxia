/**
 * `@softistx/alxia-react-router/vite`: `alxia()`, the Vite plugin that makes alxia
 * the server of a React Router app, under `react-router dev` and in
 * `react-router build`, with or without an `app/server.ts`.
 */
import { join, relative } from 'node:path';
// Types only: the plugin runs on whichever Vite the app has, never on a
// copy of this package's own.
import type { Plugin, ResolvedConfig } from 'vite';
import { ssrEnvironment } from './bundle';
import { type PrecompressOptions, precompressClient } from './compress';
import {
	clientPath,
	contextOf,
	DEFAULT,
	isChildCompiler,
	SERVER,
	serverBuildOptions,
	serverFile,
} from './config';
import { serveDev } from './dev';
import { NAME, PASS_THROUGH, serverEntry } from './entry';
import { hostsToAdd, wantedHosts } from './hosts';
import { inlineAliases, inlinedFile } from './inline';
import { servePreview } from './preview';
import { requireBun } from './runtime';
import { type AlxiaWorkerOptions, buildAppWorker } from './worker';

export type { PrecompressOptions } from './compress';
export type { AlxiaWorkerOptions } from './worker';

export interface AlxiaOptions {
	/**
	 * The server file, relative to Vite's root: a module whose default export
	 * is `createServer()` from `@softistx/alxia-react-router`. By default `server.ts`
	 * in React Router's app directory, `app/server.ts`, when it exists, and
	 * otherwise `createServer()` with no options.
	 */
	readonly entry?: string;
	/**
	 * The service worker, bundled into `build/client/service-worker.js` after
	 * `react-router build`, with its precache list: a file relative to Vite's
	 * root, or options (`file`, `contract`, `offline`, `precacheRoutes`,
	 * `precacheAssets`, `precacheFiles`, `maxPrecacheBytes`, `minify`). By default `app/service-worker.ts` when it exists, and
	 * nothing without it; `false` builds none. Needs Bun.
	 */
	readonly worker?: false | string | AlxiaWorkerOptions;
	/**
	 * Writes `.br` and `.gz` copies beside the client build's compressible
	 * files (JavaScript, CSS, HTML, SVG, JSON, text, WebAssembly, source
	 * maps, fonts) of at least `minSize` bytes (1024), after the service
	 * worker is built: the server sends them to a browser that accepts them.
	 * On by default; `false` writes none.
	 */
	readonly precompress?: false | PrecompressOptions;
	/**
	 * Hosts added to Vite's `server.allowedHosts` and `preview.allowedHosts`,
	 * beside the comma-separated `DEV_ALLOWED_HOSTS` variable and the hosts
	 * the app's own config sets (a leading dot allows the subdomains too).
	 * For a dev tunnel on a public hostname. Never allows every host: an app
	 * that set `allowedHosts: true` keeps it. Nothing by default.
	 */
	readonly allowedHosts?: readonly string[];
}

const RESOLVED_SERVER = `\0${SERVER}`;
const RESOLVED_DEFAULT = `\0${DEFAULT}`;

/**
 * Whether there is a server to be: not in the Vite server React Router
 * compiles route modules in, nor in a single-page app. Throws when the
 * server build would be split in several.
 */
function servesApp(resolved: ResolvedConfig): boolean {
	// React Router compiles route modules in a Vite server of its own,
	// with every plugin but its own: there is nothing to serve there.
	if (isChildCompiler(resolved)) return false;
	const rr = contextOf(resolved);
	// A single-page app has no server to be.
	if (rr.ssr && rr.serverBundles !== undefined) {
		throw new Error(
			`${NAME}: serverBundles splits React Router's server build in several, and alxia serves one. Remove serverBundles from react-router.config.ts.`,
		);
	}
	return rr.ssr;
}

/**
 * The Vite plugin that makes alxia the server of a React Router app,
 * anywhere in `plugins`:
 *
 * ```ts
 * export default defineConfig({ plugins: [alxia(), reactRouter()] });
 * ```
 *
 * - **`react-router dev`**: every request Vite does not answer itself —
 *   pages, data, `/api` — goes to the server, loaded through Vite's SSR
 *   runner. HMR, an edit to the server, the app's own context keys and
 *   its WebSocket routes work, with no restart.
 * - **`react-router build`**: `build/server/index.js` is the server, with
 *   React Router's build inside it. `bun build/server/index.js` listens on
 *   `PORT` (3000) and `HOST` (`0.0.0.0`); importing it starts nothing.
 * - **`vite preview`**: every request goes to that built server, as it
 *   would answer it; so does React Router's prerendering.
 * - **Built for Bun**: the `ssr` environment resolves packages with the
 *   `bun` export condition, leaves `bun` and `bun:*` external, and targets
 *   `esnext` unless the app set a target. What the app set is kept.
 * - **Self-contained**: `react-router build` bundles every package into
 *   `build/server/index.js` (`ssr.noExternal: true`), so `build/` runs with
 *   no `node_modules`. `ssr.external` keeps the packages it names external,
 *   and `ssr.external: true` all of them.
 *
 * The server is `app/server.ts`'s default export, `createServer()` from
 * `@softistx/alxia-react-router`, or without that file `createServer()` as it is.
 */
export function alxia(options: AlxiaOptions = {}): Plugin {
	let config: ResolvedConfig | undefined;
	let enabled = true;

	return {
		name: NAME,
		// Before React Router's plugin, wherever it is listed: its config reads
		// the server build's input from this one's, and its dev middleware,
		// which would render the pages without alxia, comes after this one's.
		enforce: 'pre',
		config(userConfig, env) {
			const wanted = wantedHosts(
				options.allowedHosts,
				process.env['DEV_ALLOWED_HOSTS'],
			);
			const server = hostsToAdd(userConfig.server?.allowedHosts, wanted);
			// Preview inherits the server's list when it has none: it then takes
			// the server's hosts along with the added ones.
			const own = userConfig.preview?.allowedHosts;
			const inherited = userConfig.server?.allowedHosts;
			const preview =
				wanted.length > 0 &&
				own === undefined &&
				inherited !== undefined &&
				inherited !== true
					? hostsToAdd(undefined, [...inherited, ...wanted])
					: hostsToAdd(own ?? inherited, wanted);
			const hosts = {
				...(server === undefined ? {} : { server: { allowedHosts: server } }),
				...(preview === undefined
					? {}
					: { preview: { allowedHosts: preview } }),
			};
			if (env.command === 'serve') {
				return { ...hosts, ...inlineAliases() };
			}
			if (env.command !== 'build') return;
			// Vite 7's types know neither `rolldownVersion` nor `rolldownOptions`.
			const meta = this.meta as { readonly rolldownVersion?: string };
			const bundler = serverBuildOptions(meta.rolldownVersion !== undefined);
			return { environments: { ssr: { build: bundler as never } } };
		},
		configEnvironment(name, options, env) {
			// After every config hook, React Router's included: the server
			// environment as the app and the plugins left it, built for Bun.
			// An app that chose `ssr.target: 'webworker'` keeps Vite's own.
			if (name !== 'ssr' || env.isSsrTargetWebworker === true) return;
			return ssrEnvironment(options, env.command);
		},
		configResolved(resolved) {
			config = resolved;
			enabled = servesApp(resolved);
		},
		resolveId(id) {
			if (id === SERVER) return RESOLVED_SERVER;
			if (id === DEFAULT) return RESOLVED_DEFAULT;
			// An absolute path is never external: see inline.ts.
			if (this.environment?.name === 'ssr') return inlinedFile(id);
			return undefined;
		},
		load(id) {
			if (id !== RESOLVED_SERVER && id !== RESOLVED_DEFAULT) return;
			if (config === undefined) return;
			// Disabled, a single-page app: React Router still builds its server
			// build, to render index.html, from this input.
			if (!enabled) return PASS_THROUGH;
			const dev = config.command === 'serve';
			const file =
				id === RESOLVED_DEFAULT ? undefined : serverFile(options.entry, config);
			return serverEntry({
				file,
				label: file === undefined ? '' : relative(config.root, file),
				dev,
				client: dev ? undefined : clientPath(config),
			});
		},
		buildApp: {
			// After React Router's builder: its client build, the one the worker reads.
			order: 'post',
			async handler() {
				if (config === undefined) return;
				await buildAppWorker(config, options.worker);
				if (!enabled || options.precompress === false) return;
				const done = await precompressClient(
					join(contextOf(config).buildDirectory, 'client'),
					options.precompress,
				);
				config.logger.info(
					`✓ ${done.files} client files precompressed (${(done.bytes / 1024).toFixed(0)} kB → ${(done.brotliBytes / 1024).toFixed(0)} kB brotli)`,
				);
			},
		},
		configureServer(server) {
			if (!enabled) return;
			requireBun('react-router dev');
			return serveDev(server, options.entry);
		},
		configurePreviewServer(server) {
			if (!enabled) return;
			// React Router prerenders through a preview server of its own,
			// resolved as `serve` too: the message cannot tell the two apart.
			requireBun(
				'vite preview, or a react-router build that prerenders,',
				'bun --bun vite preview or bun --bun react-router build',
			);
			// Before Vite's own files: the built server answers every request.
			servePreview(server);
		},
	};
}
