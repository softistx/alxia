import { redirect } from 'react-router';
import { callbackRoute, type OidcError, signOutRoute } from '../oidc';
import { isPrefetch, refusedPrefetch } from '../oidc/ahead';
import { isForeignSubrequest, refusedForeign } from '../oidc/foreign';
import { signInRefusal } from '../oidc/limit';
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
		const line = `clavix sign-in refused [${reference}] ${error.code}: ${error.message}`;
		// A flood past the limit must not fill the warnings.
		if (error.code === 'rate-limited') c.log.info?.(line);
		else c.log.warn(line);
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
	const refuse = refusal(c);
	const callback = callbackRoute(c.lazy, {
		onError: refuse,
		limit: c.signInLimit,
	});
	const signOut = signOutRoute(c.lazy, { origin: c.origin });
	return {
		start: {
			async loader({ request, context }) {
				// A hovered link must not push a request or set a flow cookie.
				if (isPrefetch(request)) return refusedPrefetch();
				// Refused before it is counted: another site spends nobody's budget.
				if (c.signInLimit && isForeignSubrequest(request)) {
					return refusedForeign();
				}
				const limited =
					c.signInLimit &&
					(await signInRefusal(c.signInLimit, context, 'start'));
				if (limited) {
					// The sign-in page keeps where the visitor was going.
					limited.next =
						new URL(request.url).searchParams.get('next') ?? undefined;
					return refuse(limited);
				}
				await c.core();
				return c.lazy.signIn(request, stepUpOf(c.stepUp, request));
			},
		},
		callback: {
			async loader({ request, context }) {
				await c.core();
				return callback.loader({ request, context });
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
