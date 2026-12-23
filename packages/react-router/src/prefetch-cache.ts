/**
 * The data a prefetch brought, kept by the browser just long enough for the
 * click that follows: Chromium asks again for a `.data` answer with no
 * freshness of its own, so a hover would only double the loaders' work.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import {
	type BaseContext,
	defineMiddleware,
	type Empty,
	type Middleware,
	settle,
	withHeaders,
} from '@softistx/alxia';
import { isPrefetch } from './prefetch';

/** How a reusable answer is cached: the browser's own cache, for one click. */
const REUSABLE = 'private, max-age=5';

/**
 * A cookie changed by every request that may write: the reusable answers vary
 * on `Cookie`, so none fetched before the write is read after it.
 */
const STAMP = '__alxia_data';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/** The requests `prefetchCache()` watches: only theirs may be reusable. */
const watched = new WeakSet<Request>();

const answering = new AsyncLocalStorage<{ reusable: boolean }>();

/** What the request being answered got must not be read again, such as a session it could not refresh. */
export function dontReuse(): void {
	const answer = answering.getStore();
	if (answer) answer.reusable = false;
}

// `/oidc` and `/clavix` reach it by this symbol, never by an import
// (`oidc/ahead.ts`): a page's code loads them, and this module is the server's.
Reflect.set(
	globalThis,
	Symbol.for('@softistx/alxia-react-router:dont-reuse'),
	dontReuse,
);

/**
 * The middleware that lets a `<Link prefetch>` save its click a request.
 * `createServer()` mounts it; an app that calls `reactRouter()` itself mounts
 * it first, before any middleware that writes.
 *
 * ```ts
 * app.use(prefetchCache());
 * ```
 *
 * A successful `.data` answer to a prefetch is sent `private, max-age=5` with
 * `Vary: Cookie, Referer`, never one that sets a cookie, redirects, fails or has a
 * `Cache-Control` of its own route. Every request a browser sends that may
 * write (`POST`, `PUT`, `PATCH`, `DELETE`) is answered with a new
 * `__alxia_data` cookie, so the answers prefetched before it are not reused.
 */
export function prefetchCache(): Middleware<Empty, Promise<Response>> {
	return defineMiddleware(async function prefetchCache(ctx, next) {
		const writes = !SAFE.has(ctx.request.method);
		if (!writes) watched.add(ctx.request);
		const response = await settle(ctx, next());
		if (writes) return stamped(ctx.request, response);
		// A cookie added after the page was rendered takes the freshness back.
		return response.headers.get('cache-control') === REUSABLE &&
			(response.status !== 200 || response.headers.has('set-cookie'))
			? withHeaders(response, (headers) =>
					headers.set('cache-control', 'private, no-store'),
				)
			: response;
	});
}

/** `response` with a new stamp, when a browser sent the request. */
function stamped(request: Request, response: Response): Response {
	// A webhook or a script has no HTTP cache to outdate.
	if (!request.headers.has('sec-fetch-mode')) return response;
	const value = crypto.randomUUID().slice(0, 8);
	return withHeaders(response, (headers) =>
		headers.append(
			'set-cookie',
			`${STAMP}=${value}; Path=/; HttpOnly; SameSite=Lax`,
		),
	);
}

/**
 * Renders the answer to `ctx`'s request, and marks it reusable when it is the
 * data of a prefetch that `prefetchCache()` watches.
 */
export async function reusably(
	ctx: BaseContext,
	render: () => Promise<Response>,
): Promise<Response> {
	const answer = { reusable: wanted(ctx) };
	const response = await answering.run(answer, render);
	if (
		!answer.reusable ||
		response.status !== 200 ||
		response.headers.has('set-cookie') ||
		response.headers.has('cache-control') ||
		ctx.set.headers.has('cache-control')
	)
		return response;
	return withHeaders(response, (headers) => {
		headers.set('cache-control', REUSABLE);
		// The page asking is part of the key: once it is the current page, its
		// `revalidate()` comes from another and reads the server.
		headers.append('vary', 'Cookie, Referer');
	});
}

/** A prefetch of another page's data. */
function wanted({ request, url }: BaseContext): boolean {
	if (!watched.has(request) || request.method !== 'GET') return false;
	if (!url.pathname.endsWith('.data') || !isPrefetch(request)) return false;
	// The current page's own data is what `revalidate()` asks for after a push
	// or a poll: never answer that from a prefetch. With no `Referer` there is
	// no telling, so nothing is reused.
	const from = request.headers.get('referer');
	return from !== null && pageOf(url.href) !== pageOf(from);
}

/** The page a document or `.data` URL is for, comparable between the two. */
function pageOf(href: string): string {
	const url = new URL(href, 'http://localhost');
	url.searchParams.delete('_routes');
	const path = url.pathname
		.replace(/\.data$/, '')
		.replace(/^\/_root$/, '/')
		.replace(/\/_$/, '/');
	return `${path}?${url.searchParams}`;
}
