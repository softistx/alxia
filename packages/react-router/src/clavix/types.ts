import type { ProviderLike } from '../context';
import type { OidcClient, OidcEnvSource, OidcError, OidcUser } from '../oidc';
import type { SignInLimit } from '../oidc/limit';
import type { SessionLimit } from '../oidc/session-limit';
import type { ApiUrls, Send } from './api-url';
import type { ClavixLanding, LandingOptions } from './landing';
import type { ClavixRelay } from './relay';
import type { ClavixStepUpUrlOptions } from './step-up';

/** The route paths; each has a default. */
export interface ClavixPaths {
	/** Starts the sign-in (PAR, PKCE, DPoP). `/auth/clavix` by default. */
	readonly start?: string | undefined;
	/** The issuer's return address. `/auth/clavix/callback` by default; register it with the client. */
	readonly callback?: string | undefined;
	/** The app's sign-in page. `/sign-in` by default. */
	readonly signIn?: string | undefined;
}

/** The step-up the start route may ask the issuer for; see {@link ClavixRoutesOptions.stepUp}. */
export interface ClavixStepUp {
	/**
	 * The authentication levels (`acr_values`) the start route may request, in the issuer's
	 * words. Clavix issues `urn:clavix:acr:mfa` and the bare `phr`, and answers with the
	 * weakest requested value the session meets: `['urn:clavix:acr:mfa']` alone accepts
	 * passkey users too (the `acr` comes back as `mfa`), `['phr']` alone requires a passkey,
	 * and listing both is harmless. The callback accepts an id token whose `acr` is any one of them.
	 */
	readonly acrValues: readonly string[];
	/** Always send `prompt=login` on a step-up, so the issuer asks again even with a live session. */
	readonly prompt?: 'login' | undefined;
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
	/**
	 * Lets the start route ask for a stronger sign-in: `/auth/clavix?step-up=1` forwards
	 * `acr_values` (and `prompt=login` when `stepUp.prompt` is `'login'` or the URL has
	 * `prompt=login`) in the pushed request, and the callback refuses the sign-in
	 * (`acr-mismatch`) when the id token's `acr` is not one of them. Without it, `step-up` and
	 * `prompt` in the URL are ignored and nothing changes.
	 */
	readonly stepUp?: ClavixStepUp | undefined;
	/**
	 * Counts, by the visitor's address, each start and each callback that matches a
	 * sign-in this browser started, before any call to Clavix. A start another site
	 * made other than by navigating gets an empty 403. A visitor over the limit lands on the sign-in page (`down`); a refused
	 * callback keeps its cookie and code. Both loaders then need their whole args,
	 * `context` included. No limit by default.
	 */
	readonly signInLimit?: SignInLimit | undefined;
	/**
	 * `oidcClient`'s `sessionLimit`: how often one copy of a session may refresh, and
	 * sign out with revocation. A refused refresh is an outage (the cookie is kept); a refused
	 * sign-out still signs out, without revoking. No limit by default.
	 */
	readonly sessionLimit?: SessionLimit | undefined;
	/** The environment; `process.env` by default. */
	readonly env?: OidcEnvSource['env'];
	/** Reads a secret file; for a test. */
	readonly readFile?: OidcEnvSource['readFile'];
	/** Stats a secret file; for a test. */
	readonly statFile?: OidcEnvSource['statFile'];
	/** Every call to the issuer and the API; the global `fetch` by default (read at each call). */
	readonly fetch?: Send | undefined;
	/**
	 * Logs a refusal under its reference; `console` by default. A `rate-limited`
	 * one (a sign-in, or a revocation skipped at sign-out) goes to `info`, and nowhere
	 * when the logger has none.
	 */
	readonly log?:
		| (Pick<Console, 'warn'> & Partial<Pick<Console, 'info'>>)
		| undefined;
	/** Called when a token revocation at sign-out fails (the sign-out goes on). Logs a warning by default. */
	readonly onRevokeError?: ((error: OidcError) => void) | undefined;
	/** `oidcClient`'s `refreshFlightMs`: how long, in ms, a finished refresh is shared with calls that still carry the spent refresh token. 10000 by default. */
	readonly refreshFlightMs?: number | undefined;
	/** `oidcClient`'s `issuerTimeoutMs`: the deadline, in ms, of each call to Clavix (not of the API calls). 10000 by default. */
	readonly issuerTimeoutMs?: number | undefined;
}

export type Args = {
	readonly request: Request;
	/** The loader's own `context`; `signInLimit` reads the visitor's address from it. */
	readonly context?: ProviderLike | undefined;
};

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
	/**
	 * The signed-in user (refreshed when due), read once per request. `null`
	 * without a session, and also while the issuer cannot refresh an ended token:
	 * the cookie is kept, and `sendOf` or `viewer` throw the transient `OidcError`.
	 */
	userOf(request: Request): Promise<OidcUser | null>;
	/**
	 * A `fetch` for the request's calls to the API as the user. Throws
	 * `SessionExpired` when the session ended, and the transient `OidcError` when
	 * the issuer cannot refresh it: answer 503.
	 */
	sendOf(
		request: Request,
		options?: { readonly expired?: (() => Response) | undefined },
	): Send;
	/** What a request gets for an ended session: a redirect to sign-in for a GET or HEAD, a 401 `session-expired` JSON otherwise. */
	expiredAnswer(request: Request): Response;
	/**
	 * The root middleware that puts the cookies of a refresh on every response of the
	 * app, so no route has to: `export const middleware = [clavix.middleware];` in
	 * `app/root.tsx`. It awaits `next()`, then adds the `Set-Cookie` of the rotation the
	 * request made (thrown redirects and responses, resource routes and `.data`
	 * requests included), once, and never after a response that already sets the session
	 * cookie (a sign-out, an ended session, or a `withRefreshedCookies` call still in a
	 * route). It starts no refresh. The cookie goes on the response's headers, so a
	 * refresh that first happens after a streamed response started (a deferred loader
	 * promise) cannot be added: read the session in a loader that is awaited, such as
	 * the root's `viewer`.
	 *
	 * It answers what `next` answers, so it fits a `Route.MiddlewareFunction[]`.
	 */
	middleware<Result>(
		args: { readonly request: Request },
		next: () => Promise<Result>,
	): Promise<Result>;
	/** The `Set-Cookie` of a refresh this request made, to put on its response. Not needed once {@link ClavixRoutes.middleware} is the root's. */
	refreshedCookies(request: Request): Promise<string[]>;
	/** The response with the request's refreshed cookies added (the relays cannot set a cookie themselves). Not needed once {@link ClavixRoutes.middleware} is the root's. */
	withRefreshedCookies(request: Request, response: Response): Promise<Response>;
	/** A `Set-Cookie` that ends the sealed token cookie, for one that no longer opens. */
	clearCookie(): Promise<string>;
	/**
	 * The signed-in viewer of the request, loaded once per request through the app's own
	 * function: `load(send)` runs the app's GraphQL query with `send` (the request's `sendOf`).
	 * `null` without a session. A session that ended throws the answer (a redirect to sign-in
	 * for a GET, a 401 otherwise), even when the GraphQL client swallowed the `SessionExpired`.
	 * An issuer that cannot answer throws the transient `OidcError`, swallowed or not.
	 * The refreshed cookies reach the response through {@link ClavixRoutes.middleware}, mounted once in the root.
	 */
	viewer<T>(
		request: Request,
		load: (send: Send) => Promise<T | null>,
	): Promise<T | null>;
	/** The start URL of a step-up for `next` (see {@link clavixStepUpUrl}), on this app's start path. */
	stepUpUrl(
		next?: string | null,
		options?: Omit<ClavixStepUpUrlOptions, 'start'>,
	): string;
	/** The relays' side: `/media` and `/live` through DPoP; 503 while the issuer cannot refresh. */
	readonly relay: ClavixRelay;
}
