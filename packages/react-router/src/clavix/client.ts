import { redirect } from 'react-router';
import {
	callbackRoute,
	type OidcClient,
	type OidcEnvSource,
	type OidcError,
	type OidcUser,
	oidcClient,
	signOutRoute,
} from '../oidc';
import { hasCookie, readCookie, serializeCookie } from '../session/serialize';
import {
	type ApiUrls,
	checkApiUrls,
	rewritingFetch,
	type Send,
} from './api-url';
import { type ClavixSettings, readSettings, withDefaults } from './env';
import {
	type ClavixLanding,
	expiredAnswerOf,
	type LandingOptions,
	landingOf,
} from './landing';
import { CLAVIX_PARAMS } from './notice';
import { clavixRefusalOf, needsReference, supportReference } from './refusal';
import { relays } from './relay';
import { sender } from './send';
import { appendSetCookies, requestStates } from './state';

/** The route paths; each has a default. */
export interface ClavixPaths {
	/** Starts the sign-in (PAR, PKCE, DPoP). `/auth/clavix` by default. */
	readonly start?: string | undefined;
	/** The issuer's return address. `/auth/clavix/callback` by default; register it with the client. */
	readonly callback?: string | undefined;
	/** The app's sign-in page. `/sign-in` by default. */
	readonly signIn?: string | undefined;
}

/** Options of {@link clavixRoutes}. */
export interface ClavixRoutesOptions {
	/** Whether cookies are `Secure` and `__Host-` prefixed: `!import.meta.env.DEV`. Not read from the environment: a built `dist` has no `import.meta.env`. */
	readonly secure: boolean;
	/** The API the session calls, at its public and internal addresses. */
	readonly api: ApiUrls & {
		/** The API's GraphQL path, under `publicUrl`; the resource (RFC 8707) the token is for unless `CLAVIX_AUDIENCE` says otherwise. `/graphql` by default. */
		readonly graphqlPath?: string | undefined;
	};
	/** The app's own origin (or a function giving it), from which `CLAVIX_REDIRECT_URI` and `CLAVIX_POST_LOGOUT_REDIRECT_URI` default, and which sign-out checks the request against. */
	readonly appOrigin?: string | (() => string | undefined) | undefined;
	/** Scopes beside `openid`, `profile`, `email` and `offline_access`, such as the API's own scope. */
	readonly scopes?: readonly string[] | undefined;
	readonly paths?: ClavixPaths | undefined;
	/** The environment; `process.env` by default. */
	readonly env?: OidcEnvSource['env'];
	/** Reads a secret file; for a test. */
	readonly readFile?: OidcEnvSource['readFile'];
	/** Stats a secret file; for a test. */
	readonly statFile?: OidcEnvSource['statFile'];
	/** Every call to the issuer and the API; the global `fetch` by default (read at each call). */
	readonly fetch?: Send | undefined;
	/** Logs a refusal under its reference; `console` by default. */
	readonly log?: Pick<Console, 'warn'> | undefined;
	/** Called when a token revocation at sign-out fails (the sign-out goes on). Logs a warning by default. */
	readonly onRevokeError?: ((error: OidcError) => void) | undefined;
}

type Args = { readonly request: Request };

/** What {@link clavixRoutes} gives. */
export interface ClavixRoutes {
	/** Reads and checks `CLAVIX_*` now, so a bad environment stops the boot with named problems (`OidcEnvError`). Called by every route, so a first request fails the same way. A failure is not cached. */
	ready(): Promise<void>;
	/** The relying party, built on first use. */
	oidc(): Promise<OidcClient>;
	/** The API's public URL for a path (`/graphql` by default): the one a proof names. Pass it to the client you send with `sendOf`. */
	apiUrl(path?: string): string;
	/** The route modules, as the router file exports them. */
	readonly routes: {
		/** `/auth/clavix`: `loader` redirects to the issuer. */
		readonly start: { loader: (args: Args) => Promise<Response> };
		/** `/auth/clavix/callback`: `loader` finishes the sign-in, or redirects a refusal to the sign-in page. */
		readonly callback: { loader: (args: Args) => Promise<Response> };
		/** `/sign-out`: `action` ends the session and goes to the issuer's `end_session_endpoint`; a GET only redirects home. */
		readonly signOut: {
			action: (args: Args) => Promise<Response>;
			loader: (args: Args) => Promise<Response>;
		};
	};
	/** The sign-in page's loader decision; see {@link LandingOptions}. Throws a redirect when the page is not shown. */
	landing(request: Request, options?: LandingOptions): Promise<ClavixLanding>;
	/** Whether the request carries the sealed token cookie, read from its `Cookie` header alone. */
	hasSession(request: Request): Promise<boolean>;
	/** The signed-in user (refreshed when due), `null` without a session; read once per request. */
	userOf(request: Request): Promise<OidcUser | null>;
	/** A `fetch` for the request's calls to the API as the user. Throws `SessionExpired` when the session ended. */
	sendOf(
		request: Request,
		options?: { readonly expired?: (() => Response) | undefined },
	): Send;
	/** What a request gets for an ended session: a redirect to sign-in for a GET or HEAD, a 401 `session-expired` JSON otherwise. */
	expiredAnswer(request: Request): Response;
	/** The `Set-Cookie` of a refresh this request made, to put on its response. */
	refreshedCookies(request: Request): Promise<string[]>;
	/** The response with the request's refreshed cookies added (the relays cannot set a cookie themselves). */
	withRefreshedCookies(request: Request, response: Response): Promise<Response>;
	/** A `Set-Cookie` that ends the sealed token cookie, for one that no longer opens. */
	clearCookie(): Promise<string>;
	/** The relays' side: `/media` and `/live` through DPoP. */
	readonly relay: ReturnType<typeof relays>;
}

/**
 * A BFF that signs in with Clavix, provider-only by default: the routes, the
 * sign-in page's decision, the session helpers and the relays, over
 * `oidcClient` with PAR, PKCE and DPoP, tokens sealed in a `__Host-` cookie,
 * a refresh in one flight and a sign-out that revokes. The API is called at
 * its internal address while the proofs name its public one.
 *
 * @example
 * export const clavix = clavixRoutes({
 *   secure: !import.meta.env.DEV,
 *   api: { publicUrl: process.env.API_PUBLIC_URL!, internalUrl: process.env.API_URL },
 *   appOrigin: process.env.APP_ORIGIN,
 *   scopes: ['app:api'],
 * });
 * await clavix.ready();
 * // app/routes/auth.clavix.ts: export const { loader } = clavix.routes.start;
 */
export function clavixRoutes(options: ClavixRoutesOptions): ClavixRoutes {
	const urls = checkApiUrls(options.api);
	const graphqlPath = options.api.graphqlPath ?? '/graphql';
	const paths = {
		start: options.paths?.start ?? '/auth/clavix',
		callback: options.paths?.callback ?? '/auth/clavix/callback',
		signIn: options.paths?.signIn ?? '/sign-in',
	};
	const log = options.log ?? console;
	const origin = () =>
		typeof options.appOrigin === 'function'
			? options.appOrigin()
			: options.appOrigin;
	const transport: Send = (input, init) =>
		(options.fetch ?? fetch)(input, init);

	interface Built {
		readonly client: OidcClient;
		readonly settings: ClavixSettings;
	}
	let built: Promise<Built> | undefined;
	const build = async (): Promise<Built> => {
		const settings = await readSettings({
			env: withDefaults(options.env ?? process.env, {
				appOrigin: origin(),
				callbackPath: paths.callback,
				signInPath: paths.signIn,
			}),
			readFile: options.readFile,
			statFile: options.statFile,
		});
		const resource = settings.audience ?? `${urls.publicBase}${graphqlPath}`;
		const client = oidcClient({
			...settings,
			secure: options.secure,
			scopes: ['profile', 'email', ...(options.scopes ?? []), 'offline_access'],
			// The access token is for the API, whose public GraphQL URL is the resource (RFC 8707).
			tokenParams: { resource },
			authorizationParams: { resource },
			par: 'always',
			dpop: {},
			revokeOnLogout: true,
			fetch: rewritingFetch(transport, urls.publicBase, urls.internalBase),
			signInPath: paths.signIn,
			onRevokeError:
				options.onRevokeError ??
				((error) => log.warn(`clavix: revocation failed (${error.code})`)),
		});
		return { client, settings };
	};
	const core = (): Promise<Built> => {
		built ??= build().catch((error) => {
			built = undefined;
			throw error;
		});
		return built;
	};
	const oidc = async () => (await core()).client;
	const states = requestStates(oidc);

	const signedOutName = async () => {
		const { settings } = await core();
		return `${options.secure ? '__Host-' : ''}${settings.name}_signed_out`;
	};
	const clearCookie = async () => {
		const client = await oidc();
		return serializeCookie(client.names.session, '', {
			maxAge: 0,
			secure: options.secure,
		});
	};
	const hasSession = async (request: Request) =>
		hasCookie(request, (await oidc()).names.session);

	const lazy = {
		callback: async (request: Request) => (await oidc()).callback(request),
		logout: async (request: Request) => (await oidc()).logout(request),
		signIn: async (request: Request) => (await oidc()).signIn(request),
	};

	const callback = callbackRoute(lazy, {
		onError: (error) => {
			const reference = supportReference();
			log.warn(
				`clavix sign-in refused [${reference}] ${error.code}: ${error.message}`,
			);
			const kind = clavixRefusalOf(error.code, error.message);
			// Logged for every refusal; shown only when the visitor cannot fix it alone.
			const query = new URLSearchParams({ [CLAVIX_PARAMS.error]: kind });
			if (needsReference(kind)) query.set(CLAVIX_PARAMS.reference, reference);
			return redirect(`${paths.signIn}?${query}`, { headers: error.headers });
		},
	});
	const signOut = signOutRoute(lazy, { origin });

	const publicUrlFor = (path: string) => `${urls.publicBase}${path}`;
	const relay = relays(
		{
			hasSession,
			latestOf: async (request) => (await states.of(request)).latest,
		},
		urls,
	);

	return {
		async ready() {
			await core();
		},
		oidc,
		apiUrl: (path = graphqlPath) => publicUrlFor(path),
		routes: {
			start: {
				async loader({ request }) {
					await core();
					return lazy.signIn(request);
				},
			},
			callback: {
				async loader({ request }) {
					await core();
					return callback.loader({ request });
				},
			},
			signOut: {
				/**
				 * Ends the session at once: the tokens are revoked (a slow revocation never
				 * holds it), the cookie goes, and the browser leaves for the issuer's
				 * `end-session`, which returns to the sign-in page, where a notice says so.
				 */
				async action({ request }) {
					await core();
					const response = await signOut.action({ request });
					const name = await signedOutName();
					return appendSetCookies(response, [
						serializeCookie(name, '1', { maxAge: 120, secure: options.secure }),
					]);
				},
				async loader({ request }) {
					await core();
					return signOut.loader({ request });
				},
			},
		},
		async landing(request, landingOptions) {
			const { settings } = await core();
			const name = await signedOutName();
			return landingOf(
				{
					paths,
					signedOut: {
						was: (req) => readCookie(req, name) === '1',
						clear: () =>
							serializeCookie(name, '', { maxAge: 0, secure: options.secure }),
					},
					clearCookie,
					endSessionUrl: async () => {
						// No `id_token_hint`: the BFF holds none after sign-out, so the issuer asks its own confirmation.
						const url = new URL(
							`${settings.issuer.replace(/\/+$/, '')}/end-session`,
						);
						url.searchParams.set('client_id', settings.clientId);
						if (settings.postLogoutRedirectUri) {
							url.searchParams.set(
								'post_logout_redirect_uri',
								settings.postLogoutRedirectUri,
							);
						}
						return url.toString();
					},
					session: async (req) => {
						const has = await hasSession(req);
						const user = has ? (await states.of(req)).user : null;
						return {
							has,
							live: user !== null,
							cookies: user ? await states.refreshed(req) : [],
						};
					},
				},
				request,
				landingOptions,
			);
		},
		hasSession,
		async userOf(request) {
			return (await states.of(request)).user;
		},
		sendOf(request, sendOptions) {
			const expired =
				sendOptions?.expired ?? (() => expiredAnswerOf(paths.signIn, request));
			return sender(oidc, states.of, request, expired);
		},
		expiredAnswer: (request) => expiredAnswerOf(paths.signIn, request),
		refreshedCookies: (request) => states.refreshed(request),
		async withRefreshedCookies(request, response) {
			if (!(await hasSession(request))) return response;
			return appendSetCookies(response, await states.refreshed(request));
		},
		clearCookie,
		relay,
	};
}
