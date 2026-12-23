/**
 * What the relying party does with a prefetch. Its own copy of `isPrefetch`
 * and a signal by symbol, never an import of `../prefetch` or
 * `../prefetch-cache`: a page's code imports from `/clavix`, which shares no
 * chunk with the main entry, whose `node:async_hooks` breaks a browser
 * (`boundary.spec.ts`).
 */

/** As `isPrefetch` of the main entry (`ahead.spec.ts` holds them equal). */
export function isPrefetch(request: Request): boolean {
	const sec = request.headers.get('sec-purpose');
	const purpose = sec ?? request.headers.get('purpose');
	if (purpose === null || !/^prefetch\b/i.test(purpose.trim())) return false;
	return sec !== null || new URL(request.url).pathname.endsWith('.data');
}

/** The answer to a prefetch of a sign-in: nothing done, nothing kept. */
export function refusedPrefetch(): Response {
	return new Response(null, {
		status: 503,
		headers: { 'cache-control': 'no-store' },
	});
}

/** Where `prefetch-cache.ts` leaves its `dontReuse`, once a server loads it. */
const DONT_REUSE = Symbol.for('@softistx/alxia-react-router:dont-reuse');

/** The answer under way must not be read again; nothing without a prefetch cache. */
export function dontReuse(): void {
	const signal: unknown = Reflect.get(globalThis, DONT_REUSE);
	if (typeof signal === 'function') signal();
}
