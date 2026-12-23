/**
 * Whether the browser sent `request` ahead of a click: a `<link
 * rel="prefetch">` (what `<Link prefetch>` renders) or a speculation rule,
 * read from `Sec-Purpose`. The legacy `Purpose` of an older browser counts
 * only on a `.data` request, what `<Link prefetch>` asks for: such a browser
 * also sends it on a document it then shows (Safari's preload), so that one
 * answers as a click.
 *
 * For a loader whose `GET` has a side effect (it starts a sign-in, spends
 * something): refuse the prefetch, and the click asks again.
 *
 * ```ts
 * if (isPrefetch(request)) throw new Response(null, { status: 503 });
 * ```
 *
 * A browser that sends neither header cannot be told apart from a click, nor
 * can a document sent with `Purpose` alone: give the links to such a route
 * `prefetch="none"` too.
 */
export function isPrefetch(request: Request): boolean {
	const sec = request.headers.get('sec-purpose');
	const purpose = sec ?? request.headers.get('purpose');
	if (purpose === null || !/^prefetch\b/i.test(purpose.trim())) return false;
	return sec !== null || new URL(request.url).pathname.endsWith('.data');
}
