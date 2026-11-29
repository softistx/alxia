import type { OidcContext } from './context';
import { dpopBinding, dpopThumbprint } from './dpop';
import { decodeJwt } from './flow';
import type { Stored } from './stored';
import type { OidcUser } from './types';

/** The user a loader reads, from the session's tokens; remembers them for `refresh`. */
export async function toUser(
	ctx: OidcContext,
	stored: Stored,
	headers: Headers,
): Promise<OidcUser> {
	const user: OidcUser = {
		claims: decodeJwt(stored.idToken),
		accessToken: stored.accessToken,
		idToken: stored.idToken,
		expiresAt: stored.expiresAt,
		headers,
		dpop: stored.dpop
			? dpopBinding({
					key: stored.dpop,
					thumbprint: await dpopThumbprint(stored.dpop),
					accessToken: stored.accessToken,
					nonces: ctx.nonces,
					fetch: ctx.fetcher,
					now: ctx.now,
				})
			: null,
		fetch: ctx.fetcher,
	};
	ctx.stores.set(user, stored);
	return user;
}
