import { redirect } from 'react-router';
import { safeNext } from '../session/model/safe-next';
import type { OidcContext } from './context';
import { refreshing } from './refresh';
import { isStored, type Stored } from './stored';
import { commit } from './tokens';
import type { OidcUser } from './types';
import { toUser } from './user';

/** `OidcClient.oidcUser`: the signed-in user (refreshed if due), or `null`. */
export async function oidcUser(
	ctx: OidcContext,
	request: Request,
): Promise<OidcUser | null> {
	const headers = new Headers();
	const sealed = ctx.cookies.token(request);
	if (!sealed) return null;
	const opened = await ctx.tokenSeal.open(sealed);
	if (!isStored(opened)) {
		headers.append('Set-Cookie', ctx.cookies.destroy());
		return null;
	}
	let stored: Stored = opened;
	if (stored.expiresAt - ctx.refreshSkewSeconds * 1000 <= ctx.now()) {
		try {
			if (!stored.refreshToken) throw new Error('no refresh token');
			stored = await refreshing(ctx, stored, stored.refreshToken);
			await commit(ctx, headers, stored);
		} catch {
			// A transient failure keeps a still-valid access token going.
			if (stored.expiresAt <= ctx.now()) return null;
		}
	}
	return toUser(ctx, stored, headers);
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

/** `OidcClient.requireOidcUser`: the user, else a thrown redirect to the sign-in route. */
export async function requireOidcUser(
	ctx: OidcContext,
	request: Request,
): Promise<OidcUser> {
	const user = await oidcUser(ctx, request);
	if (user) return user;
	const headers = new Headers();
	if (ctx.cookies.token(request)) {
		headers.append('Set-Cookie', ctx.cookies.destroy());
	}
	return toSignIn(ctx, request, headers);
}
