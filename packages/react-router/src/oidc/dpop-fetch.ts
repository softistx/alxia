import type { OidcClient } from './client';
import type { OidcUser } from './types';

/** A `fetch` that calls a resource as one signed-in user. */
export type DpopFetch = (
	input: string | URL,
	init?: RequestInit,
) => Promise<Response>;

/** The part of the relying party `dpopFetch` needs. */
export type DpopRefresher = Pick<OidcClient, 'refresh'>;

/** Options of {@link dpopFetch}. */
export interface DpopFetchOptions {
	/**
	 * Called with the new user each time the access token or its expiry changes
	 * (parallel calls sharing one refresh report it once). Its `headers` hold the
	 * `Set-Cookie` to pass with the route's answer (the last one wins: each refresh
	 * starts from the previous user, so the cookie it sets replaces the older one).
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
 * sends `Authorization: Bearer <token>` through the client's own `fetch`.
 *
 * It keeps the last user it got. Before each call it asks `oidc.refresh` for a
 * fresh one, which refreshes from that user's own tokens (never the request's
 * cookie, whose refresh token a rotation spends) only when the access token
 * ends within `refreshSkewSeconds`. A body must be a string or bytes, since a
 * stream cannot be sent twice.
 *
 * @example
 * const user = await oidc.requireOidcUser(request);
 * let latest = user;
 * const api = dpopFetch(oidc, user, { onUser: (next) => (latest = next) });
 * const orders = await (await api('https://api.example.com/orders?page=2')).json();
 * return data({ orders }, { headers: latest.headers });
 */
export function dpopFetch(
	oidc: DpopRefresher,
	user: OidcUser,
	options: DpopFetchOptions = {},
): DpopFetch {
	let last = user;
	return async (input, init) => {
		const next = await oidc.refresh(last);
		if (
			next.accessToken !== last.accessToken ||
			next.expiresAt !== last.expiresAt
		) {
			last = next;
			options.onUser?.(next);
		}
		if (last.dpop) return last.dpop.fetch(input, init);
		const headers = new Headers(init?.headers);
		headers.set('authorization', `Bearer ${last.accessToken}`);
		return last.fetch(String(input), { ...init, headers });
	};
}
