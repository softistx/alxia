/**
 * Whether the browser sent `request` ahead of a click: a `<link
 * rel="prefetch">` (what `<Link prefetch>` renders) or a speculation rule,
 * read from `Sec-Purpose`, or `Purpose` for an older browser.
 *
 * For a loader whose `GET` has a side effect (it starts a sign-in, spends
 * something): refuse the prefetch, and the click asks again.
 *
 * ```ts
 * if (isPrefetch(request)) throw new Response(null, { status: 503 });
 * ```
 *
 * A browser that sends neither header cannot be told apart from a click: give
 * the links to such a route `prefetch="none"` too.
 */
export function isPrefetch(request: Request): boolean {
	const purpose =
		request.headers.get('sec-purpose') ?? request.headers.get('purpose');
	return purpose !== null && /^prefetch\b/i.test(purpose.trim());
}

/** The answer to a prefetch of a sign-in: nothing done, nothing kept. */
export function refusedPrefetch(): Response {
	return new Response(null, {
		status: 503,
		headers: { 'cache-control': 'no-store' },
	});
}
