/**
 * Whether another site made the browser ask for this other than as a page of
 * its own: an image, a frame, a `no-cors` request. A top-level navigation
 * passes wherever it came from, and so does a browser sending no `Sec-Fetch-*`.
 */
export function isForeignSubrequest(request: Request): boolean {
	const site = request.headers.get('sec-fetch-site');
	if (site === null || site === 'same-origin' || site === 'none') return false;
	return !(
		request.headers.get('sec-fetch-mode') === 'navigate' &&
		request.headers.get('sec-fetch-dest') === 'document'
	);
}

export const refusedForeign = (): Response =>
	new Response(null, {
		status: 403,
		headers: { 'cache-control': 'no-store' },
	});
