import { safeNext } from '../session/model/safe-next';
import { readCookie } from '../session/serialize';

/** The cookie's value for a sign-out that asked for no page. */
const PLAIN = '1';

/** The longest encoded `next` the cookie holds: a browser drops a cookie over 4096 bytes, name and value. */
const MAX_ENCODED = 3500;

/**
 * The value of the signed-out cookie for what a sign-out posted: the `next` of
 * its JSON body when it is a path of this site that a cookie can hold, `1`
 * otherwise. Call it only once the request has passed the same-site check.
 */
export async function signedOutValue(request: Request): Promise<string> {
	const type = request.headers.get('content-type') ?? '';
	if (!type.startsWith('application/json')) return PLAIN;
	const body: unknown = await request.json().catch(() => null);
	const next = (body as { next?: unknown } | null)?.next;
	if (typeof next !== 'string') return PLAIN;
	const path = safeNext(next);
	const held = path !== '/' && encodeURIComponent(path).length <= MAX_ENCODED;
	return held ? path : PLAIN;
}

/**
 * What the signed-out cookie named `name` says: `null` when the visitor did not
 * just sign out, else the page to come back to, checked again, `null` for none.
 */
export function signedOutOf(
	request: Request,
	name: string,
): { readonly next: string | null } | null {
	const value = readCookie(request, name);
	if (value === PLAIN) return { next: null };
	if (!value?.startsWith('/')) return null;
	const path = safeNext(value);
	return { next: path === '/' ? null : path };
}
