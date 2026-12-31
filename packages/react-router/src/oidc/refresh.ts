import { dontReuse } from './ahead';
import type { OidcContext } from './context';
import { OidcError, ownError } from './errors';
import { tokenRequest } from './flow';
import { admitRefresh, limitKey } from './session-limit';
import { invalidGrants } from './spent';
import type { Stored } from './stored';
import { commit, toStored } from './tokens';
import type { OidcUser } from './types';
import { toUser } from './user';

/** The users read for a prefetch, whose tokens are never refreshed. */
export const held = new WeakSet<OidcUser>();

/** Why a prefetch gets no refresh: the cookie is kept, and the click asks again. */
export const notOnPrefetch = (): OidcError =>
	new OidcError(
		'refresh-failed',
		'A prefetch never refreshes the session: the request that follows does.',
		undefined,
		{ transient: true },
	);

/** One refresh per refresh token: parallel callers share the flight. */
export function refreshing(
	ctx: OidcContext,
	stored: Stored,
	key: string,
): Promise<Stored> {
	const { flights } = ctx;
	const flying = flights.get(key);
	if (flying) return owned(flying);
	const flight = (async () => {
		// Inside the flight: parallel callers share it and are counted once.
		const limit = ctx.options.sessionLimit;
		const spent = limit ? await limitKey(ctx, key) : undefined;
		// Refused for good already: a dead copy of a cookie costs one call.
		const refused = spent ? ctx.refused.get(spent) : undefined;
		if (refused) throw refused;
		if (limit) await admitRefresh(ctx, limit, key, ctx.issuerTimeoutMs);
		// Read first: an outage here fails before the refresh token is spent.
		const prepared = await ctx.issuerApi.prepare();
		const answer = await tokenRequest(
			ctx.issuerFetcher,
			prepared.document.token_endpoint,
			ctx.client,
			{
				...ctx.extraTokenParams,
				grant_type: 'refresh_token',
				refresh_token: key,
				scope: ctx.scopes.join(' '),
			},
			'refresh-failed',
			ctx.signing(stored.dpop),
		).catch((error: unknown) => {
			if (spent && error instanceof OidcError && invalidGrants.has(error)) {
				ctx.refused.set(spent, error);
			}
			throw error;
		});
		try {
			const checked = await toStored(
				ctx,
				answer,
				undefined,
				stored,
				stored.dpop,
				prepared,
			);
			return checked.stored;
		} catch (cause) {
			// `null` keeps the old token, as `toStored` does.
			const rotated = (answer.refresh_token ?? key) !== key;
			throw rotated ? sessionLost(cause) : cause;
		}
	})();
	flights.set(key, flight);
	// Rotation: parallel requests still carry the spent refresh token for a moment.
	const forget = () => {
		const timer = setTimeout(() => flights.delete(key), ctx.refreshFlightMs);
		// A pending forget never keeps the process alive.
		if (typeof timer === 'object') timer.unref();
	};
	// A lost session stays in flight too: the spent token is not presented again.
	flight.then(forget, (error: unknown) =>
		endsSession(error) ? forget() : flights.delete(key),
	);
	return owned(flight);
}

/** The flight, failing with an error of the caller's own. */
const owned = (flight: Promise<Stored>): Promise<Stored> =>
	flight.catch((error: unknown) => {
		const copy = ownError(error);
		if (endsSession(error)) lost.add(copy as object);
		throw copy;
	});

const lost = new WeakSet<object>();

function sessionLost(cause: unknown): OidcError {
	const error = new OidcError(
		'refresh-failed',
		'The issuer rotated the refresh token and the new tokens could not be kept: the session has ended.',
		undefined,
		{ cause },
	);
	lost.add(error);
	return error;
}

/**
 * Seals the tokens of a refresh that presented `key` into `headers`. After a
 * rotation, tokens that cannot be sealed are lost, and the session with them.
 */
export async function keep(
	ctx: OidcContext,
	headers: Headers,
	next: Stored,
	key: string,
): Promise<void> {
	try {
		await commit(ctx, headers, next);
	} catch (cause) {
		throw next.refreshToken === key ? cause : sessionLost(cause);
	}
}

/** Whether a failed refresh ended the session, though its access token may still be valid. */
export const endsSession = (error: unknown): boolean =>
	error instanceof OidcError && lost.has(error);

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
	const due =
		refreshOptions.force ||
		stored.expiresAt - ctx.refreshSkewSeconds * 1000 <= ctx.now();
	if (!due) return user;
	if (held.has(user)) {
		// Refused by the API, a forced refresh: the answer is not one to keep.
		if (refreshOptions.force) dontReuse();
		if (stored.expiresAt > ctx.now()) return user;
		throw notOnPrefetch();
	}
	const headers = new Headers();
	try {
		if (!stored.refreshToken) throw new Error('no refresh token');
		const next = await refreshing(ctx, stored, stored.refreshToken);
		await keep(ctx, headers, next, stored.refreshToken);
		return toUser(ctx, next, headers);
	} catch (cause) {
		const error =
			cause instanceof OidcError
				? cause
				: new OidcError('refresh-failed', 'The refresh failed.', undefined, {
						cause,
					});
		// A failure keeps a still-valid access token going.
		if (!endsSession(error) && stored.expiresAt > ctx.now()) {
			refreshOptions.onFailure?.(error);
			return user;
		}
		throw error;
	}
}
