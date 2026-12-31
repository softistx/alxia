import { callback } from './callback';
import { createContext } from './context';
import { logout } from './logout';
import { type RefreshOptions, refresh } from './refresh';
import { oidcUser, requireOidcUser } from './session';
import { signIn } from './signin';
import type {
	OidcCallbackOptions,
	OidcOptions,
	OidcSignInOptions,
	OidcUser,
} from './types';

/** The relying party `oidcClient` returns. */
export interface OidcClient {
	/** The route action or loader that starts the sign-in: a redirect to the issuer. `?next=` is kept, through `safeNext`. */
	signIn(request: Request, options?: OidcSignInOptions): Promise<Response>;
	/** The redirect route: checks state, exchanges the code, validates the id token, sets the token cookie and redirects to `next`. Throws `OidcError`. */
	callback(request: Request, options?: OidcCallbackOptions): Promise<Response>;
	/** The signed-in user (refreshed if due), or `null`. */
	oidcUser(request: Request): Promise<OidcUser | null>;
	/**
	 * Refreshes `user` from its own tokens (not the request's cookie, which a rotation
	 * leaves behind) when its access token ends within `refreshSkewSeconds`, and returns
	 * the new user, whose `headers` hold the `Set-Cookie` to send; `user` itself when
	 * nothing is due, or with `{ force: true }` always. A forced refresh inside the
	 * flight window of `refreshFlightMs` shares that flight's tokens; with no refresh
	 * token it returns `user` while its access token is valid. A refresh that fails
	 * throws `OidcError` (`refresh-failed`) when the access token has ended, else
	 * returns `user` (and calls `onFailure`). The error's `transient` tells an issuer
	 * that could not answer from one that refused. It also throws, not transient,
	 * when the issuer rotated the refresh token and the new tokens could not be
	 * kept (an id token that does not verify, a cookie too large): the session has
	 * ended, and `cause` says why. Only a user this client returned can be
	 * refreshed (else `TypeError`).
	 */
	refresh(user: OidcUser, options?: RefreshOptions): Promise<OidcUser>;
	/**
	 * Like `oidcUser`, but throws a redirect to the sign-in route (with a safe `next`) when there
	 * is none, clearing the cookie. When the access token has ended and the refresh failed for a
	 * transient reason, it throws that `OidcError` instead and keeps the cookie.
	 */
	requireOidcUser(request: Request): Promise<OidcUser>;
	/** Clears the token cookie (after revoking the tokens with `revokeOnLogout`) and redirects to the issuer's `end_session_endpoint` (with `id_token_hint`), else to `postLogoutRedirectUri` or `/`. Call it from an action. */
	logout(request: Request): Promise<Response>;
	/** The cookie names as sent, prefixes included. */
	readonly names: { readonly session: string; readonly challenge: string };
}

/**
 * A BFF as the relying party of an external OpenID Connect issuer:
 * authorization code with PKCE (S256), state and nonce in a short-lived
 * `__Host-` challenge cookie, discovery (cached), the code exchange, the id
 * token validated against the issuer's keys (`jose`, an optional peer), the
 * tokens in a sealed `__Host-` cookie, a single-flight refresh and
 * RP-initiated logout.
 *
 * @example
 * export const oidc = oidcClient({
 *   issuer: 'https://id.example.com',
 *   clientId: 'my-app',
 *   clientSecret: process.env.OIDC_CLIENT_SECRET,
 *   redirectUri: 'https://app.example.com/auth/callback',
 *   scopes: ['openid', 'profile', 'email', 'offline_access'],
 *   secret: process.env.SESSION_SECRET!,
 *   name: 'my-app_oidc',
 *   secure: !import.meta.env.DEV,
 * });
 * // routes/auth.callback.ts: export const loader = ({ request }) => oidc.callback(request);
 * // any loader: const { claims, headers } = await oidc.requireOidcUser(request);
 */
export function oidcClient(options: OidcOptions): OidcClient {
	const ctx = createContext(options);
	return {
		names: ctx.cookies.names,
		oidcUser: (request) => oidcUser(ctx, request),
		refresh: (user, refreshOptions) => refresh(ctx, user, refreshOptions),
		requireOidcUser: (request) => requireOidcUser(ctx, request),
		signIn: (request, signInOptions) => signIn(ctx, request, signInOptions),
		callback: (request, options) => callback(ctx, request, options),
		logout: (request) => logout(ctx, request),
	};
}
