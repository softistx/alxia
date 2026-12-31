import type { JWTPayload } from 'jose';
import type { DpopAlgorithm, DpopBinding } from './dpop';
import type { OidcError } from './errors';
import type { Fetcher } from './flow';
import type { SessionLimit } from './session-limit';

/** What `oidcClient` takes. */
export interface OidcOptions {
	/** The issuer's identifier, exactly as its discovery document names it (no trailing slash needed). */
	readonly issuer: string;
	readonly clientId: string;
	/** The secret of a confidential client, sent as `client_secret_basic`. Omit it for a public client. */
	readonly clientSecret?: string | undefined;
	/** The absolute URL of the route that calls `callback`; registered with the issuer. */
	readonly redirectUri: string;
	/** `['openid', 'profile', 'email']` by default; `openid` is always sent. Add `offline_access` for a refresh token. */
	readonly scopes?: readonly string[] | undefined;
	/** Seals the cookies (AES-256-GCM): at least 32 characters, from the environment, never committed. Changing it signs everyone out. */
	readonly secret: string;
	/** The base name of the cookies, e.g. `'my-app_oidc'`; `__Host-` is added when `secure`. */
	readonly name: string;
	/** The app is served over HTTPS. Required, never read from the environment: pass `!import.meta.env.DEV`. */
	readonly secure: boolean;
	/** The route that starts the sign-in (it calls `signIn`). `'/sign-in'` by default. */
	readonly signInPath?: string | undefined;
	/** Where the issuer sends the browser after `logout`; it must be registered with the issuer. */
	readonly postLogoutRedirectUri?: string | undefined;
	/** How long the token cookie lives when there is a refresh token. 30 days by default; otherwise it ends with the access token. */
	readonly sessionSeconds?: number | undefined;
	/** Refresh when the access token ends within this many seconds. 60 by default. */
	readonly refreshSkewSeconds?: number | undefined;
	/** How long, in ms, parallel refreshes with one refresh token share one flight, so a rotating issuer sees it once. 10000 by default; from 0 to 2147483647, and well under the access token's lifetime. */
	readonly refreshFlightMs?: number | undefined;
	/** Clock difference accepted on `exp` and `iat`. 30 by default. */
	readonly clockToleranceSeconds?: number | undefined;
	/** Id token signature algorithms accepted. `RS256`, `PS256`, `ES256` and `EdDSA` by default. */
	readonly algorithms?: readonly string[] | undefined;
	/** Extra parameters of the authorization request, e.g. `{ prompt: 'login' }`. */
	readonly authorizationParams?: Readonly<Record<string, string>> | undefined;
	/**
	 * Extra parameters of the token request, sent on the code exchange and on every refresh,
	 * e.g. `{ resource: 'https://api.example' }` (RFC 8707). The parameters the flow owns
	 * (`grant_type`, `code`, `redirect_uri`, `code_verifier`, `refresh_token`, `scope`) win over these, and `client_id` and `client_secret` are ignored.
	 */
	readonly tokenParams?: Readonly<Record<string, string>> | undefined;
	/**
	 * Pushed authorization requests (RFC 9126): the authorization request is POSTed to the issuer's
	 * `pushed_authorization_request_endpoint` with the client's authentication, and the browser is
	 * redirected with `client_id` and `request_uri` alone.
	 * `'auto'` (default) pushes when discovery says `require_pushed_authorization_requests: true`;
	 * `'always'` pushes whatever discovery says (and fails with `par-failed` without an endpoint);
	 * `'never'` always sends the parameters in the redirect.
	 */
	readonly par?: 'auto' | 'always' | 'never' | undefined;
	/**
	 * Binds the tokens to a key with DPoP (RFC 9449). Off by default. A key pair per sign-in
	 * (`ES256` by default, or `EdDSA`) is made at `signIn` and kept in the sealed cookies with the
	 * session; the token endpoint (code and refresh) gets a proof, a `use_dpop_nonce` answer is
	 * retried once with the nonce sent, and `OidcUser.dpop` signs the proofs of calls to a resource.
	 */
	readonly dpop?: { readonly alg?: DpopAlgorithm | undefined } | undefined;
	/**
	 * Revoke the refresh token and the access token at `logout` (RFC 7009). Off by default.
	 * When on and discovery has a `revocation_endpoint`, `logout` POSTs the refresh token
	 * (`token_type_hint=refresh_token`) then the access token (`token_type_hint=access_token`),
	 * with the client's authentication and the DPoP proof of the token endpoint. A failure
	 * (network error, non-2xx) never blocks the logout: the cookie is cleared and the redirect
	 * sent, and the failure goes to `onRevokeError`.
	 */
	readonly revokeOnLogout?: boolean | undefined;
	/**
	 * The most, in milliseconds, one call to the issuer may take, its body included: discovery,
	 * the keys, the token endpoint and the pushed authorization request. Past it the call fails
	 * with a transient `OidcError`: the session is kept. A refresh waits as long, and no longer,
	 * for `sessionLimit`. 10000 by default. Revocation has
	 * `revokeTimeoutMs`; the app's API calls have no deadline.
	 */
	readonly issuerTimeoutMs?: number | undefined;
	/** The most `logout` waits for the revocations, in ms, both together, with the `sessionLimit` check before them (half of it at most). 3000 by default. A stalled endpoint is aborted and reported as `revoke-failed`; the sign-out goes on. */
	readonly revokeTimeoutMs?: number | undefined;
	/** Called with each revocation failure at `logout` (an `OidcError` with code `revoke-failed`, `discovery-failed`, or `rate-limited` when `sessionLimit` refused). Nothing by default. */
	readonly onRevokeError?: ((error: OidcError) => void) | undefined;
	/**
	 * How often one copy of a session may refresh, and sign out with revocation. `check` runs
	 * before the call, only when one would be made. A refused refresh is a transient `rate-limited`
	 * `OidcError` that keeps the session; a refused sign-out still signs out locally and at
	 * end-session, skips the revocation and tells `onRevokeError`. With it, a refresh token refused
	 * with `invalid_grant` and a completed revocation are remembered, and not sent to the issuer
	 * again. Nothing limited by default.
	 */
	readonly sessionLimit?: SessionLimit | undefined;
	/** The `fetch` used for discovery, the keys and the token endpoint; global `fetch` by default. */
	readonly fetch?: Fetcher | undefined;
	/** The clock, in ms; `Date.now` by default. */
	readonly now?: (() => number) | undefined;
}

/** What one `signIn` call adds to the authorization request, e.g. for a step-up. */
export interface OidcSignInOptions {
	/**
	 * `acr_values` to request (space-joined, in the order given). They are kept in the
	 * sign-in challenge, and the callback refuses the sign-in (`acr-mismatch`) when the
	 * id token's `acr` is not one of them. Empty or omitted: nothing is requested or checked.
	 */
	readonly acrValues?: readonly string[] | undefined;
	/** The `prompt` parameter, e.g. `'login'` to ask the user to authenticate again. */
	readonly prompt?: 'login' | 'consent' | 'select_account' | 'none' | undefined;
}

/** What one `callback` call adds, e.g. a limit on how often a sign-in is finished. */
export interface OidcCallbackOptions {
	/**
	 * Runs once the request matches a sign-in this browser started (its cookie,
	 * `state`, `iss` and `code`), before any call to the issuer. An `OidcError` it
	 * answers is thrown with no `Set-Cookie`, so the sign-in can still be finished.
	 * What it throws propagates. `callbackRoute` fills it from its `limit`.
	 */
	readonly beforeExchange?:
		| (() => OidcError | undefined | Promise<OidcError | undefined>)
		| undefined;
}

/** The signed-in user a loader reads. */
export interface OidcUser {
	/** The id token's claims. */
	readonly claims: JWTPayload;
	readonly accessToken: string;
	readonly idToken: string;
	/** When the access token ends, in ms. */
	readonly expiresAt: number;
	/** `Set-Cookie` when the tokens were refreshed, else empty: pass it with the loader's answer. */
	readonly headers: Headers;
	/** Signs the proofs of calls to a resource when the tokens are DPoP-bound (`dpop` option, and the issuer sent `token_type: DPoP`), else `null`. */
	readonly dpop: DpopBinding | null;
	/** The `fetch` the client was given (global `fetch` by default): `dpopFetch` sends a bearer call through it. */
	readonly fetch: Fetcher;
}
