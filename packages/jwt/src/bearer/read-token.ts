/** Where a request's token was read from, and under which scheme. */
export interface TokenRead {
	readonly token: string;
	/** `Bearer`, an extension scheme as declared, or `cookie`. */
	readonly scheme: string;
	readonly from: 'headers' | 'cookies';
}

/**
 * Reads the token of a request: `Authorization: Bearer <token>`, then an
 * extension scheme (`extras` maps its lower-case name to its declared name),
 * then the cookie. An `Authorization` header that names `Bearer` or an
 * extension scheme but carries no parsable token is `'missing'`: the cookie
 * is not tried. Another scheme (`Basic`) counts as no header.
 */
export function readToken(
	request: Request,
	extras: ReadonlyMap<string, string>,
	cookie: string | undefined,
): TokenRead | 'missing' {
	const header = request.headers.get('authorization');
	const bare = header?.match(/^Bearer\s+(.+)$/i)?.[1];
	if (bare !== undefined) {
		return { token: bare, scheme: 'Bearer', from: 'headers' };
	}
	if (extras.size > 0) {
		const [, name, value] = header?.match(/^(\S+)\s+(\S+)$/) ?? [];
		const known =
			name === undefined ? undefined : extras.get(name.toLowerCase());
		if (known !== undefined && value !== undefined) {
			return { token: value, scheme: known, from: 'headers' };
		}
	}
	if (header !== null) {
		const first = header.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
		if (first === 'bearer' || extras.has(first)) return 'missing';
	}
	if (cookie === undefined) return 'missing';
	const value = new Bun.CookieMap(request.headers.get('cookie') ?? '').get(
		cookie,
	);
	if (value === undefined || value === null) return 'missing';
	return { token: value, scheme: 'cookie', from: 'cookies' };
}
