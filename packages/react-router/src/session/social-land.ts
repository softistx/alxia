import { challengeCleared, type SessionCookies } from './cookies';
import { secondFactorPath } from './model/paths';
import { safeNext } from './model/safe-next';
import { millisOf, serializeCookie } from './serialize';
import type { SocialOutcome } from './social-types';

/** What the landing reads: the app's cookies, the landing paths and parameter names, and the flow cookie's clearing. */
export interface LandContext {
	readonly cookies: SessionCookies<boolean>;
	readonly secondFactor: string;
	readonly signIn: string;
	/** `paths.linked`, when the app set one. */
	readonly linked: string | undefined;
	readonly errorParam: string;
	readonly socialParam: string;
	readonly invalid: string;
	readonly name: string;
	readonly base: string;
	readonly secure: boolean;
}

/** A 302 to `location` setting `cookies`. */
export const found = (
	location: string,
	cookies: readonly string[],
): Response => {
	const headers = new Headers({ location });
	for (const cookie of cookies) headers.append('set-cookie', cookie);
	return new Response(null, { status: 302, headers });
};

const clear = (ctx: LandContext) =>
	serializeCookie(ctx.name, '', {
		maxAge: 0,
		path: ctx.base,
		secure: ctx.secure,
	});

type ErrorParams = Extract<SocialOutcome, { kind: 'error' }>['params'];

/** An error outcome's params as string pairs: `undefined` values and the error and social parameters' own names are left out. */
function paramsOf(ctx: LandContext, params: ErrorParams): [string, string][] {
	return Object.entries(params ?? {})
		.filter(
			([key, value]) =>
				key !== ctx.errorParam &&
				key !== ctx.socialParam &&
				value !== undefined,
		)
		.map(([key, value]) => [key, String(value)]);
}

/** The sign-in page with an error code; the flow cookie is cleared. */
export function signInFailed(
	ctx: LandContext,
	code: string,
	params?: ErrorParams,
): Response {
	const url = new URLSearchParams({ [ctx.errorParam]: code });
	for (const [key, value] of paramsOf(ctx, params)) url.set(key, value);
	return found(`${ctx.signIn}?${url}`, [clear(ctx)]);
}

/** A path with a query parameter set, keeping the query and fragment it has. */
function withParam(path: string, key: string, value: string): string {
	const url = new URL(path, 'http://site.invalid');
	url.searchParams.set(key, value);
	return `${url.pathname}${url.search}${url.hash}`;
}

/** Where a sign-in `complete` outcome leads; the flow cookie is cleared on each. */
export function landOutcome(
	ctx: LandContext,
	outcome: SocialOutcome,
	kept: string,
): Response {
	const { cookies, invalid } = ctx;
	if (outcome.kind === 'error') {
		return signInFailed(ctx, outcome.code, outcome.params);
	}
	// A `linked` outcome belongs to a link flow; in a sign-in it opens nothing.
	if (outcome.kind === 'linked') return signInFailed(ctx, invalid);
	if (outcome.kind === 'session') {
		// A session with no token or no readable, future end would be set and dead at once.
		if (
			!outcome.token ||
			!outcome.expiresAt ||
			millisOf(outcome.expiresAt) <= Date.now()
		) {
			return signInFailed(ctx, invalid);
		}
		return found(safeNext(outcome.returnTo || kept), [
			clear(ctx),
			cookies.commit(outcome.token, outcome.expiresAt),
			...challengeCleared(cookies),
		]);
	}
	if (!outcome.challenge || !cookies.commitChallenge) {
		return signInFailed(ctx, invalid);
	}
	return found(
		secondFactorPath(safeNext(outcome.returnTo || kept), ctx.secondFactor),
		[clear(ctx), cookies.commitChallenge(outcome.challenge, outcome.expiresAt)],
	);
}

/** Where a link flow lands without a `returnTo` of its own: the kept one when not `/`, else `paths.linked`, else `/`. */
const linkLanding = (ctx: LandContext, kept: string) =>
	kept !== '/' ? kept : (ctx.linked ?? '/');

/** Where a link `complete` outcome leads; the flow cookie is cleared on each, and no session is opened. */
export function landLink(
	ctx: LandContext,
	outcome: SocialOutcome,
	kept: string,
): Response {
	const failed = (code: string, params?: ErrorParams) => {
		let to = withParam(linkLanding(ctx, kept), ctx.errorParam, code);
		for (const [key, value] of paramsOf(ctx, params)) {
			to = withParam(to, key, value);
		}
		return found(safeNext(to), [clear(ctx)]);
	};
	if (outcome.kind === 'error') return failed(outcome.code, outcome.params);
	if (outcome.kind !== 'linked') return failed(ctx.invalid);
	const to = safeNext(outcome.returnTo || linkLanding(ctx, kept));
	return found(safeNext(withParam(to, ctx.socialParam, 'linked')), [
		clear(ctx),
	]);
}

/** Where `link` sends a request from another site: the link landing with the error code. No cookie is set or cleared, so an attacker cannot end a flow in progress. */
export function linkRefused(
	ctx: LandContext,
	kept: string,
	code: string,
): Response {
	return found(
		safeNext(withParam(linkLanding(ctx, kept), ctx.errorParam, code)),
		[],
	);
}
