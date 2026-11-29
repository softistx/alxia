/**
 * Whether a proof's `htu` names this request: the configured public origin
 * and the request's path, the query and the fragment ignored (RFC 9449
 * section 4.3). The scheme and host compare without case and without a
 * default port (`:443`, `:80`) as URL parsing normalises them; the path
 * compares exactly (a trailing slash matters); a `htu` with userinfo never
 * matches.
 */
export function sameUrl(htu: string, origin: string, path: string): boolean {
	try {
		const claimed = new URL(htu);
		if (claimed.username !== '' || claimed.password !== '') return false;
		const expected = new URL(path, origin);
		return (
			claimed.origin + claimed.pathname === expected.origin + expected.pathname
		);
	} catch {
		return false;
	}
}
