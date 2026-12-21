import { serializeCookie } from '../session/serialize';
import { clavixCore } from './core';
import { endSessionUrlOf, expiredAnswerOf, landingOf } from './landing';
import { refreshMiddleware } from './middleware';
import { relays } from './relay';
import { routeModules } from './routes';
import { sender } from './send';
import { signedOutOf } from './signed-out';
import { appendSetCookies, requestStates } from './state';
import { clavixStepUpUrl } from './step-up';
import type { ClavixRoutes, ClavixRoutesOptions } from './types';
import { viewers } from './viewer';

export type {
	Args,
	ClavixPaths,
	ClavixRoutes,
	ClavixRoutesOptions,
	ClavixStepUp,
} from './types';

/**
 * A BFF that signs in with Clavix, provider-only by default: the routes, the
 * sign-in page's decision, the session helpers and the relays, over
 * `oidcClient` with PAR, PKCE and DPoP, tokens sealed in a `__Host-` cookie,
 * a refresh in one flight and a sign-out that revokes. The API is called at
 * its internal address while the proofs name its public one, and a call to any
 * other address is refused.
 *
 * @example
 * export const clavix = clavixRoutes({
 *   secure: !import.meta.env.DEV,
 *   api: { publicUrl: process.env.API_PUBLIC_URL!, internalUrl: process.env.API_URL },
 *   appOrigin: process.env.APP_ORIGIN,
 *   scopes: ['app:api'],
 * });
 * await clavix.ready();
 * // app/routes/auth.clavix.ts: export const loader = clavix.routes.start.loader;
 */
export function clavixRoutes(options: ClavixRoutesOptions): ClavixRoutes {
	const c = clavixCore(options);
	const states = requestStates(c.oidc);
	const expiredFor = (request: Request) =>
		expiredAnswerOf(c.paths.signIn, request);
	const sendOf: ClavixRoutes['sendOf'] = (request, sendOptions) =>
		sender(
			c.oidc,
			states.of,
			request,
			sendOptions?.expired ?? (() => expiredFor(request)),
			c.urls,
		);
	const relay = relays(
		{
			hasSession: c.hasSession,
			stateOf: states.of,
		},
		c.urls,
	);

	return {
		async ready() {
			await c.core();
		},
		oidc: c.oidc,
		apiUrl: (path = c.graphqlPath) => `${c.urls.publicBase}${path}`,
		routes: routeModules(c),
		async landing(request, landingOptions) {
			const { settings } = await c.core();
			const name = await c.signedOutName();
			const clear = () =>
				serializeCookie(name, '', { maxAge: 0, secure: c.secure });
			return landingOf(
				{
					paths: c.paths,
					signedOut: { read: (req) => signedOutOf(req, name), clear },
					clearCookie: c.clearCookie,
					endSessionUrl: async () => endSessionUrlOf(settings),
					session: async (req) => {
						const has = await c.hasSession(req);
						const state = has ? await states.of(req) : null;
						const user = state?.user ?? null;
						return {
							has,
							live: user !== null,
							unreachable: state?.unreachable !== undefined,
							cookies: user ? await states.refreshed(req) : [],
						};
					},
				},
				request,
				landingOptions,
			);
		},
		hasSession: c.hasSession,
		async userOf(request) {
			return (await states.of(request)).user;
		},
		sendOf,
		viewer: viewers(c.hasSession, (request) => sendOf(request)),
		expiredAnswer: expiredFor,
		refreshedCookies: (request) => states.refreshed(request),
		middleware: refreshMiddleware({
			refreshed: (request) => states.refreshed(request),
			sessionName: async () => (await c.oidc()).names.session,
		}),
		async withRefreshedCookies(request, response) {
			if (!(await c.hasSession(request))) return response;
			return appendSetCookies(response, await states.refreshed(request));
		},
		clearCookie: c.clearCookie,
		stepUpUrl: (next, stepUpOptions) =>
			clavixStepUpUrl(next, { start: c.paths.start, ...stepUpOptions }),
		relay,
	};
}
