import { redirect } from 'react-router';
import { isPrefetch } from '../prefetch';
import { dontReuse } from '../prefetch-cache';
import { safeNext } from '../session/model/safe-next';
import type { OidcContext } from './context';
import { OidcError } from './errors';
import { endsSession, held, keep, notOnPrefetch, refreshing } from './refresh';
import { isStored, type Stored } from './stored';
import type { OidcUser } from './types';
import { toUser } from './user';

/** The request's user and, without one, the transient failure that kept it from being refreshed. */
async function sessionOf(
	ctx: OidcContext,
	request: Request,
): Promise<{ user: OidcUser | null; unreachable?: OidcError }> {
	const headers = new Headers();
	const sealed = ctx.cookies.token(request);
	if (!sealed) return { user: null };
	const opened = await ctx.tokenSeal.open(sealed);
	if (!isStored(opened)) {
		headers.append('Set-Cookie', ctx.cookies.destroy());
		return { user: null };
	}
	let stored: Stored = opened;
	// A browser drops a prefetch the pointer leaves, its `Set-Cookie` with it:
	// a refresh token rotated here would be lost, so the click refreshes.
	const ahead = isPrefetch(request);
	if (ahead && stored.expiresAt <= ctx.now()) {
		dontReuse();
		return { user: null, unreachable: notOnPrefetch() };
	}
	if (!ahead && stored.expiresAt - ctx.refreshSkewSeconds * 1000 <= ctx.now()) {
		try {
			if (!stored.refreshToken) throw new Error('no refresh token');
			const key = stored.refreshToken;
			stored = await refreshing(ctx, stored, key);
			await keep(ctx, headers, stored, key);
		} catch (error) {
			if (endsSession(error)) return { user: null };
			// Any other failure keeps a still-valid access token going.
			if (stored.expiresAt <= ctx.now()) {
				return error instanceof OidcError && error.transient
					? { user: null, unreachable: error }
					: { user: null };
			}
		}
	}
	const user = await toUser(ctx, stored, headers);
	if (ahead) held.add(user);
	return { user };
}

/** `OidcClient.oidcUser`: the signed-in user (refreshed if due), or `null`. */
export async function oidcUser(
	ctx: OidcContext,
	request: Request,
): Promise<OidcUser | null> {
	return (await sessionOf(ctx, request)).user;
}

const toSignIn = (
	ctx: OidcContext,
	request: Request,
	headers: Headers,
): never => {
	const url = new URL(request.url);
	const next = safeNext(`${url.pathname}${url.search}`);
	const target = new URL(ctx.signInPath, url);
	target.searchParams.set('next', next);
	throw redirect(`${target.pathname}${target.search}`, { headers });
};

/**
 * `OidcClient.requireOidcUser`: the user, else a thrown redirect to the sign-in route; a transient
 * `OidcError`, with the cookie kept, when the issuer could not refresh it.
 */
export async function requireOidcUser(
	ctx: OidcContext,
	request: Request,
): Promise<OidcUser> {
	const { user, unreachable } = await sessionOf(ctx, request);
	if (user) return user;
	if (unreachable) throw unreachable;
	const headers = new Headers();
	if (ctx.cookies.token(request)) {
		headers.append('Set-Cookie', ctx.cookies.destroy());
	}
	return toSignIn(ctx, request, headers);
}
