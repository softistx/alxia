import type { OidcContext } from './context';
import { OidcError } from './errors';
import { tokenRequest } from './flow';
import type { Stored } from './stored';
import { commit, toStored } from './tokens';
import type { OidcUser } from './types';
import { toUser } from './user';

/** One refresh per refresh token: parallel callers share the flight. */
export function refreshing(
	ctx: OidcContext,
	stored: Stored,
	key: string,
): Promise<Stored> {
	const { flights } = ctx;
	const flying = flights.get(key);
	if (flying) return flying;
	const flight = (async () => {
		const document = await ctx.issuerApi.discover();
		const answer = await tokenRequest(
			ctx.fetcher,
			document.token_endpoint,
			ctx.client,
			{
				...ctx.extraTokenParams,
				grant_type: 'refresh_token',
				refresh_token: key,
				scope: ctx.scopes.join(' '),
			},
			'refresh-failed',
			ctx.signing(stored.dpop),
		);
		return (await toStored(ctx, answer, undefined, stored, stored.dpop)).stored;
	})();
	flights.set(key, flight);
	// Rotation: parallel requests still carry the spent refresh token for a moment.
	const forget = () => {
		const timer = setTimeout(() => flights.delete(key), ctx.refreshFlightMs);
		// A pending forget never keeps the process alive.
		if (typeof timer === 'object') timer.unref();
	};
	flight.then(forget, () => flights.delete(key));
	return flight;
}

/** Options of `OidcClient.refresh`. */
export interface RefreshOptions {
	/** Refresh even when nothing is due. */
	readonly force?: boolean | undefined;
	/** Called when the refresh failed and `user` is returned because its access token is still valid. */
	readonly onFailure?: ((error: OidcError) => void) | undefined;
}

/** `OidcClient.refresh`: a new user from the tokens of `user`, when due or forced. */
export async function refresh(
	ctx: OidcContext,
	user: OidcUser,
	refreshOptions: RefreshOptions = {},
): Promise<OidcUser> {
	const stored = ctx.stores.get(user);
	if (!stored) {
		throw new TypeError(
			'oidc.refresh(): the user was not returned by this client.',
		);
	}
	if (
		!refreshOptions.force &&
		stored.expiresAt - ctx.refreshSkewSeconds * 1000 > ctx.now()
	) {
		return user;
	}
	const headers = new Headers();
	try {
		if (!stored.refreshToken) throw new Error('no refresh token');
		const next = await refreshing(ctx, stored, stored.refreshToken);
		await commit(ctx, headers, next);
		return toUser(ctx, next, headers);
	} catch (cause) {
		const error =
			cause instanceof OidcError
				? cause
				: new OidcError('refresh-failed', 'The refresh failed.', undefined, {
						cause,
					});
		// A failure keeps a still-valid access token going.
		if (stored.expiresAt > ctx.now()) {
			refreshOptions.onFailure?.(error);
			return user;
		}
		throw error;
	}
}
