import type { OidcUser } from './oidc';

/** A `fetch` that calls a resource as one signed-in user. */
export type DpopFetch = (
	input: string | URL,
	init?: RequestInit,
) => Promise<Response>;

/** Options of {@link dpopFetch}. */
export interface DpopFetchOptions {
	/**
	 * Called with the user each call went out as. With a getter that reads the
	 * session (`() => oidc.requireOidcUser(request)`) the user's `headers` hold
	 * a `Set-Cookie` after a refresh: collect them here and pass them with the
	 * route's answer.
	 */
	readonly onUser?: ((user: OidcUser) => void) | undefined;
}

/**
 * `fetch` for the calls a loader or an action makes to an API as the signed-in
 * user. On a DPoP-bound session (`oidcClient`'s `dpop` option) each call carries
 * `Authorization: DPoP <token>` and a fresh proof (`htm`, `htu` without its
 * query, `ath`, `jti`), and a `401` with `WWW-Authenticate: DPoP
 * error="use_dpop_nonce"` is signed again with the `DPoP-Nonce` sent and
 * retried once; the nonce is remembered per server. On a bearer session it
 * sends `Authorization: Bearer <token>`.
 *
 * Give the user, or a function that returns it: a function is called for each
 * call, so a token that ended meanwhile is refreshed (`oidcUser` refreshes
 * when the access token ends within `refreshSkewSeconds`). A body must be a
 * string or bytes, since a stream cannot be sent twice.
 *
 * @example
 * const user = await oidc.requireOidcUser(request);
 * const api = dpopFetch(user);
 * const orders = await (await api('https://api.example.com/orders?page=2')).json();
 * return data({ orders }, { headers: user.headers });
 */
export function dpopFetch(
	user: OidcUser | (() => Promise<OidcUser>),
	options: DpopFetchOptions = {},
): DpopFetch {
	return async (input, init) => {
		const current = typeof user === 'function' ? await user() : user;
		options.onUser?.(current);
		if (current.dpop) return current.dpop.fetch(input, init);
		const headers = new Headers(init?.headers);
		headers.set('authorization', `Bearer ${current.accessToken}`);
		return fetch(input, { ...init, headers });
	};
}
