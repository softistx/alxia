import { data } from 'react-router';
import { isCrossSite } from './cross-site';
import type { JsonActions } from './json-actions';

/** Refuses a request from another site with a 403; reads headers only. */
export type SiteCheck = (request: Request) => void;

/**
 * The same-site rule of `readJson`: an `Origin` that is not the app's own, or
 * a `Sec-Fetch-Site` that is neither `same-origin` nor `none`, is a 403.
 * `origin` is the app's configured origin (or a getter), else the request's.
 */
export function siteCheck(
	origin?: string | (() => string | undefined) | undefined,
): SiteCheck {
	return (request) => {
		const set = typeof origin === 'function' ? origin() : origin;
		if (isCrossSite(request, set)) {
			throw data('Cross-site request refused', { status: 403 });
		}
	};
}

/**
 * Where a `jsonActions` instance keeps its site check: an enumerable property
 * under a registered symbol, so it survives `{ ...json }` and a second copy of
 * the package. Not public.
 */
export const SITE_CHECK = Symbol.for(
	'@softistx/alxia-react-router:site-check@1',
);

/** Puts the check on a `jsonActions` instance. */
export function rememberSiteCheck(actions: object, check: SiteCheck): void {
	Object.defineProperty(actions, SITE_CHECK, {
		value: check,
		enumerable: true,
		writable: false,
	});
}

/** Whether `actions` carries a site check, as every `jsonActions()` instance does. */
export const hasSiteCheck = (actions: object): boolean =>
	typeof (actions as Record<symbol, unknown>)[SITE_CHECK] === 'function';

/**
 * Refuses a cross-site request with the rule of the `jsonActions` instance
 * (its configured origin, read at each request); an object without a check
 * gets the request's own origin. It reads headers only, never the body.
 */
export function refuseCrossSite(actions: object, request: Request): void {
	const check = (actions as Record<symbol, unknown>)[SITE_CHECK];
	(typeof check === 'function' ? (check as SiteCheck) : siteCheck())(request);
}

/** Options of {@link requireSameSite}. */
export interface SameSiteOptions {
	/**
	 * The origin a request must come from, such as `https://app.example.com`:
	 * required behind a TLS-terminating proxy, where the request's own URL
	 * says `http:`. A getter is read at each request. Else the request's own
	 * origin, which is right for a host that serves several tenants.
	 */
	origin?: string | (() => string | undefined);
}

/**
 * The same-site guard for any POST, a native form or JSON: throws a 403
 * `Cross-site request refused` for an `Origin` that is not the app's own
 * (`Origin: null` and a foreign origin included) and for a `Sec-Fetch-Site`
 * that is neither `same-origin` nor `none`. A request with no `Origin` and no
 * `Sec-Fetch-Site` (a non-browser client, an old browser) goes on, as it does
 * for `readJson`: CSRF is a browser attack, and a browser sends one of them.
 * It reads headers only, never the body, so the form can still be read after.
 *
 * Pass a `jsonActions()` instance to apply its configured origin, or
 * `{ origin }`; else the request's own origin is the reference.
 */
export function requireSameSite(
	request: Request,
	from?: JsonActions | SameSiteOptions,
): void {
	if (from && hasSiteCheck(from)) {
		refuseCrossSite(from, request);
		return;
	}
	siteCheck((from as SameSiteOptions | undefined)?.origin)(request);
}
