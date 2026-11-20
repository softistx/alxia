/**
 * Binding a pending consent request to the browser that opened it. The
 * relay (`@softistx/alxia-react-router/mcp`) sets the cookie when the API's
 * `/oauth/authorize` sends the browser to the consent page; the consent route
 * (`oauthConsent`) reads it. No import: both entry points share this file.
 */

/** The app's consent page, where the API's `/oauth/authorize` sends the browser. */
export const CONSENT_PATH = '/oauth/consent';

/** The cookie over HTTPS (`__Host-`: Secure, Path=/, no Domain). */
export const CONSENT_COOKIE = '__Host-alxia_oauth_request';

/** The cookie over plain HTTP (a development server). */
export const CONSENT_COOKIE_PLAIN = 'alxia_oauth_request';

/** The header `oauthConsent` hands its `caller` to name the request this browser opened. */
export const CONSENT_REQUEST_HEADER = 'x-alxia-oauth-request';

/** Seconds the cookie lives: a pending request is short-lived. */
export const CONSENT_COOKIE_MAX_AGE = 60 * 60;

/** What `oauthConsent` hands the `caller` of its options. */
export interface ConsentBinding {
	/** The request this browser opened, or `undefined`. */
	readonly requestId: string | undefined;
	/** `{ [header]: requestId }` to forward to the API, empty without a binding. */
	readonly headers: Readonly<Record<string, string>>;
}

// A request id as janus-oauth makes one; anything else is never echoed in a cookie.
const REQUEST_ID = /^[\w-]{1,200}$/;

/** The cookie's name: `__Host-` over HTTPS, a plain one over plain HTTP. */
export const consentCookieName = (secure: boolean): string =>
	secure ? CONSENT_COOKIE : CONSENT_COOKIE_PLAIN;

/**
 * The pending request an API answer sends the browser to consent to, or
 * `undefined`. Only a 3xx to `origin`'s own `path` counts (an absolute
 * location or a relative one): an error redirect to a client's `redirect_uri`
 * that ends in `/oauth/consent` names nothing.
 */
export function consentRequestOf(
	response: Response,
	origin: string,
	path: string = CONSENT_PATH,
): string | undefined {
	if (response.status < 300 || response.status >= 400) return undefined;
	const location = response.headers.get('location');
	if (!location) return undefined;
	let url: URL;
	try {
		url = new URL(location, origin);
	} catch {
		return undefined;
	}
	if (url.origin !== new URL(origin).origin || url.pathname !== path) {
		return undefined;
	}
	const id = url.searchParams.get('request_id') ?? '';
	return REQUEST_ID.test(id) ? id : undefined;
}

/** The `Set-Cookie` value binding request `id` to this browser. */
export function consentBindingCookie(id: string, secure: boolean): string {
	return [
		`${consentCookieName(secure)}=${id}`,
		'Path=/',
		`Max-Age=${CONSENT_COOKIE_MAX_AGE}`,
		'HttpOnly',
		'SameSite=Lax',
		...(secure ? ['Secure'] : []),
	].join('; ');
}

/**
 * The request this browser opened, or `undefined`: the binding cookie named
 * by the scheme of `origin` when given (the one the relay wrote it with),
 * else by the request's own scheme.
 */
export function boundConsentRequest(
	request: Request,
	origin?: string,
): string | undefined {
	// The scheme of `origin` (else of the request) decides. Over HTTPS only the `__Host-` cookie, which a sibling subdomain or a
	// plain-HTTP attacker cannot plant; the plain name only over plain HTTP.
	const wanted = consentCookieName(
		new URL(origin ?? request.url).protocol === 'https:',
	);
	for (const part of (request.headers.get('cookie') ?? '').split(';')) {
		const at = part.indexOf('=');
		if (at < 0) continue;
		if (part.slice(0, at).trim() !== wanted) continue;
		const value = part.slice(at + 1).trim();
		if (REQUEST_ID.test(value)) return value;
	}
	return undefined;
}

/** The binding of `request`: the id its cookie names, and that id in `header`. */
export function consentBindingOf(
	request: Request,
	header: string = CONSENT_REQUEST_HEADER,
	origin?: string,
): ConsentBinding {
	const requestId = boundConsentRequest(request, origin);
	return {
		requestId,
		headers: requestId === undefined ? {} : { [header]: requestId },
	};
}
