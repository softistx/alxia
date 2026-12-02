/**
 * Whether a proof's `htu` names this request: the configured public origin
 * (already normalised by `resolveDpop`), the public path prefix a proxy strips (`''` when none) and the request's path, the query and the fragment ignored (RFC 9449
 * section 4.3). The scheme and host compare without case and without a
 * default port (`:443`, `:80`) as URL parsing normalises them; the path
 * compares exactly (a trailing slash matters; percent-escapes compare as
 * written, RFC 3986 6.2.2 normalisation is not applied, which can only refuse); a `htu` with userinfo never
 * matches.
 */
export function sameUrl(
	htu: string,
	origin: string,
	path: string,
	prefix = '',
): boolean {
	try {
		const claimed = new URL(htu);
		if (claimed.username !== '' || claimed.password !== '') return false;
		// never `new URL(path, origin)`: a path such as `//host/x` would replace the origin
		return claimed.origin === origin && claimed.pathname === `${prefix}${path}`;
	} catch {
		return false;
	}
}
