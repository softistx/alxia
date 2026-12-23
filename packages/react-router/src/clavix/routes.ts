import { redirect } from 'react-router';
import { callbackRoute, type OidcError, signOutRoute } from '../oidc';
import { isPrefetch, refusedPrefetch } from '../oidc/ahead';
import { safeNext } from '../session/model/safe-next';
import { serializeCookie } from '../session/serialize';
import type { ClavixCore } from './core';
import { CLAVIX_PARAMS } from './notice';
import { clavixRefusalOf, needsReference, supportReference } from './refusal';
import { signedOutValue } from './signed-out';
import { appendSetCookies } from './state';
import { stepUpOf } from './step-up';
import type { ClavixRoutes } from './types';

/** The callback's answer to a refusal: logged under a reference, then the sign-in page with the kind. */
const refusal =
	(c: ClavixCore) =>
	(error: OidcError): Response => {
		const reference = supportReference();
		c.log.warn(
			`clavix sign-in refused [${reference}] ${error.code}: ${error.message}`,
		);
		const kind = clavixRefusalOf(error.code, error.message);
		// Logged for every refusal; shown only when the visitor cannot fix it alone.
		const query = new URLSearchParams({ [CLAVIX_PARAMS.error]: kind });
		if (needsReference(kind)) query.set(CLAVIX_PARAMS.reference, reference);
		// A refused step-up keeps its `next`, so the page can show the notice to a live session.
		if (error.next !== undefined) query.set('next', safeNext(error.next));
		return redirect(`${c.paths.signIn}?${query}`, { headers: error.headers });
	};

/** The three route modules of {@link clavixRoutes}. */
export function routeModules(c: ClavixCore): ClavixRoutes['routes'] {
	const callback = callbackRoute(c.lazy, { onError: refusal(c) });
	const signOut = signOutRoute(c.lazy, { origin: c.origin });
	return {
		start: {
			async loader({ request }) {
				// A hovered link must not push a request or set a flow cookie.
				if (isPrefetch(request)) return refusedPrefetch();
				await c.core();
				return c.lazy.signIn(request, stepUpOf(c.stepUp, request));
			},
		},
		callback: {
			async loader({ request }) {
				await c.core();
				return callback.loader({ request });
			},
		},
		signOut: {
			/**
			 * Ends the session at once: the tokens are revoked (a slow revocation never
			 * holds it), the cookie goes, and the browser leaves for the issuer's
			 * `end-session` with the id token as hint, which returns to the sign-in page,
			 * where a notice says so. A `next` in the posted JSON body crosses that
			 * hop in the signed-out cookie.
			 */
			async action({ request }) {
				await c.core();
				const response = await signOut.action({ request });
				const name = await c.signedOutName();
				return appendSetCookies(response, [
					serializeCookie(name, await signedOutValue(request), {
						maxAge: 120,
						secure: c.secure,
					}),
				]);
			},
			async loader({ request }) {
				await c.core();
				return signOut.loader({ request });
			},
		},
	};
}
