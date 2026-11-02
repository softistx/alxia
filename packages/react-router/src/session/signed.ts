import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
	checkSameSite,
	isCookieName,
	readCookie,
	type SameSite,
	serializeCookie,
} from './serialize';

/** What `signedSession` takes. */
export interface SignedSessionOptions {
	/** The HMAC key: at least 32 characters, from the environment, never committed. Changing it signs everyone out. */
	readonly secret: string;
	/** The base name of the cookie, e.g. `'my-app_operator'`; `__Host-` is added when `secure`. */
	readonly name: string;
	/** How long a session lasts, in seconds: a positive integer. It is the cookie's `Max-Age` and, signed, its expiry. */
	readonly maxAge: number;
	/** The app is served over HTTPS. Required, never read from the environment: pass `!import.meta.env.DEV`. */
	readonly secure: boolean;
	/** `'lax'` by default. */
	readonly sameSite?: SameSite | undefined;
}

/** A signed, stateless session: no token, no store. */
export interface SignedSession {
	/** The cookie name as sent, prefix included. */
	readonly name: string;
	/** A `Set-Cookie` value starting a session of `maxAge` seconds from `now`. */
	commit(now?: number): string;
	/** A `Set-Cookie` value removing the cookie. */
	destroy(): string;
	/** Whether the request carries an unexpired cookie this secret signed. */
	valid(request: Request, now?: number): boolean;
}

const MIN_SECRET = 32;
const MAC_LENGTH = 43; // 32 bytes, base64url, unpadded
const DIGITS = /^\d{1,16}$/;

const sign = (secret: string, payload: string): string =>
	createHmac('sha256', secret).update(payload).digest('base64url');

/**
 * The session of a single local operator with no identity provider: the
 * cookie holds `<expiresAt ms>.<nonce>.<mac>`, the MAC an HMAC-SHA256 of
 * `<expiresAt>.<nonce>`, so the expiry cannot be moved without the secret.
 * `valid` checks it in constant time and never throws.
 *
 * @example
 * const operator = signedSession({
 *   secret: process.env.SESSION_SECRET!,
 *   name: 'my-app_operator',
 *   maxAge: 8 * 3600,
 *   secure: !import.meta.env.DEV,
 *   sameSite: 'strict',
 * });
 * // after the password was checked: headers.append('Set-Cookie', operator.commit())
 * // in a loader: if (!operator.valid(request)) throw redirect('/sign-in')
 */
export function signedSession(options: SignedSessionOptions): SignedSession {
	const { secret, name: base, maxAge, secure, sameSite = 'lax' } = options;
	if (typeof secret !== 'string' || secret.length < MIN_SECRET) {
		throw new TypeError(
			`signedSession(): secret must be a string of at least ${MIN_SECRET} characters.`,
		);
	}
	if (!isCookieName(base) || /^__(?:Host|Secure)-/.test(base)) {
		throw new TypeError(
			`signedSession(): the name ${JSON.stringify(base)} must be an RFC 6265 token without a __Host- or __Secure- prefix; the package adds __Host- when secure is true.`,
		);
	}
	if (!Number.isInteger(maxAge) || maxAge <= 0) {
		throw new TypeError(
			`signedSession(): maxAge must be a positive integer of seconds; got ${String(maxAge)}.`,
		);
	}
	checkSameSite('signedSession():', sameSite, secure);
	// `__Host-` holds with `Path=/` and no `Domain`, which the cookie sets.
	const name = secure ? `__Host-${base}` : base;

	return {
		name,
		commit(now = Date.now()) {
			const payload = `${now + maxAge * 1000}.${randomBytes(16).toString('base64url')}`;
			return serializeCookie(name, `${payload}.${sign(secret, payload)}`, {
				maxAge,
				secure,
				sameSite,
			});
		},
		destroy: () => serializeCookie(name, '', { maxAge: 0, secure, sameSite }),
		valid(request, now = Date.now()) {
			const value = readCookie(request, name);
			const parts = value?.split('.') ?? [];
			if (parts.length !== 3) return false;
			const [digits, nonce, mac] = parts as [string, string, string];
			if (mac.length !== MAC_LENGTH || !nonce || !DIGITS.test(digits)) {
				return false;
			}
			const expected = Buffer.from(sign(secret, `${digits}.${nonce}`));
			const given = Buffer.from(mac);
			// Same length by the check above: `timingSafeEqual` would throw otherwise.
			if (
				given.length !== expected.length ||
				!timingSafeEqual(given, expected)
			) {
				return false;
			}
			return Number(digits) > now;
		},
	};
}
