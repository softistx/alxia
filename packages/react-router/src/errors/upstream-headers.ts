/**
 * What the BFF relays (`/subscription`, `/media`) share to build the headers
 * they send to the API: the app's extra headers, fixed or per request, with
 * a `null` or `undefined` value left out, and the session token guard. It
 * reads values only and imports nothing, like `cross-site.ts`, so each relay
 * stays import-free.
 */

/** Extra headers as an app writes them: a record or a `Headers`. */
export type HeaderValues = Record<string, string | null | undefined> | Headers;

/** A token that cannot be put in a header line is no token. */
const UNSAFE = /[\r\n\0]/;

/** The token when a header can hold it, else `undefined`. */
export function usableToken(
	token: string | null | undefined,
): string | undefined {
	return token && !UNSAFE.test(token) ? token : undefined;
}

/**
 * Whether `getToken` or a signer threw because the issuer could not answer (a
 * transient `OidcError`), read by shape since the relays import nothing. The
 * relay answers 503 for it, never that nobody is signed in.
 */
export function isOutage(error: unknown): boolean {
	if (typeof error !== 'object' || error === null) return false;
	const { name, transient } = error as { name?: unknown; transient?: unknown };
	return name === 'OidcError' && transient === true;
}

/**
 * The app's `headers` option as a `Headers`: a function is called with the
 * request and the route's arguments. It throws when a name or a value is not
 * valid or when the function throws; the caller answers that.
 */
export async function extraHeaders<Args>(
	headers:
		| HeaderValues
		| ((request: Request, args: Args) => HeaderValues | Promise<HeaderValues>)
		| undefined,
	request: Request,
	args: Args,
): Promise<Headers> {
	const values =
		typeof headers === 'function' ? await headers(request, args) : headers;
	const out = new Headers();
	for (const [name, value] of values instanceof Headers
		? values.entries()
		: Object.entries(values ?? {})) {
		if (value !== null && value !== undefined) out.set(name, value);
	}
	return out;
}
