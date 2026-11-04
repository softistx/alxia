/**
 * The request an authorization link names: `request_id` (what the API sends
 * the browser with), else `request`. Empty or absent: `undefined`.
 */
export function requestIdOf(url: URL): string | undefined {
	const id =
		url.searchParams.get('request_id') ?? url.searchParams.get('request');
	const trimmed = id?.trim();
	return trimmed ? trimmed : undefined;
}

/**
 * Where the browser is sent once a request is decided: the client's own
 * callback, normalised. Only http(s) is followed (a loopback callback is
 * http), never a `javascript:` or `data:` address. Anything else:
 * `undefined`.
 */
export function followableRedirect(value: unknown): string | undefined {
	if (typeof value !== 'string') return undefined;
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return undefined;
	}
	return url.protocol === 'https:' || url.protocol === 'http:'
		? url.href
		: undefined;
}
