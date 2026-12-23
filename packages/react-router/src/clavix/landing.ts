import { redirect, redirectDocument } from 'react-router';
import { nextOf } from '../errors/page-path';
import { safeNext } from '../session/model/safe-next';
import { CLAVIX_PARAMS, type ClavixNotice, clavixNoticeOf } from './notice';

/** What the sign-in loader gives the page. */
export interface ClavixLanding {
	/** The `Set-Cookie` the page's answer must carry (a dead session cookie cleared). Pass it as the loader's `headers`. */
	readonly headers: Headers;
	/** What the page has to say, `null` for none. */
	readonly notice: ClavixNotice | null;
	/** The link of the sign-in button: a GET on the start route, `next` kept (a GET, since a CSP `form-action` may refuse a form post to the issuer). */
	readonly startHref: string;
	/** Where the visitor goes after signing in: a path of this site. */
	readonly next: string;
	/** The issuer's own sign-out, for the « also sign out of Clavix » link; `null` unless the notice is `signed-out`. */
	readonly endSessionUrl: string | null;
}

/** Options of `landing`. */
export interface LandingOptions {
	/** The app also offers another way to sign in (a password, a mailed link): the page always shows, with the Clavix button beside it. `false` by default: provider-only. */
	readonly otherMethods?: boolean | undefined;
	/** Query parameters of the app's own that also keep the page (a spent link, an accepted invitation). */
	readonly speakingParams?: readonly string[] | undefined;
}

/** The link that starts a sign-in, `next` kept. */
export const startHrefOf = (startPath: string, next: string | null): string =>
	next && next !== '/'
		? `${startPath}?${new URLSearchParams({ next })}`
		: startPath;

/** The inputs `landing` is built over. */
export interface LandingContext {
	readonly paths: { readonly start: string; readonly signIn: string };
	readonly signedOut: {
		/** `null` when the visitor did not just sign out. */
		readonly read: (
			request: Request,
		) => { readonly next: string | null } | null;
		readonly clear: () => string;
	};
	/** The issuer's `end-session` address for the signed-out page. */
	readonly endSessionUrl: () => Promise<string | null>;
	/** The request's session state: the cookie, and whether it opens. */
	readonly session: (request: Request) => Promise<{
		readonly has: boolean;
		readonly live: boolean;
		/** The cookie is good but the issuer could not refresh it. */
		readonly unreachable?: boolean | undefined;
		readonly cookies: readonly string[];
	}>;
	readonly clearCookie: () => Promise<string>;
}

/**
 * The sign-in page's loader decision, for a visitor with the app's provider
 * as its way in:
 *
 * - a signed-in visitor goes to `next`;
 * - a dead session cookie (its refresh token is gone) is cleared, so `/` stops
 *   sending the visitor back;
 * - a session the issuer could not refresh just now is kept, and the page gets
 *   the `down` notice;
 * - the signed-out cookie (set by sign-out, since the end-session redirect
 *   cannot carry a query) turns into `?signed-out=1`, so a reload keeps the page
 *   instead of sending the visitor to the issuer, whose single sign-on would sign
 *   them straight back in; the `next` the sign-out posted comes with it,
 *   unless the URL already has one;
 * - with nothing to say and no other method, a document redirect to the start
 *   route: no page with a lone button is shown.
 */
export async function landingOf(
	context: LandingContext,
	request: Request,
	options: LandingOptions = {},
): Promise<ClavixLanding> {
	const url = new URL(request.url);
	const params = url.searchParams;
	const next = safeNext(params.get('next') ?? undefined);
	const state = await context.session(request);
	const headers = new Headers();
	if (state.live) {
		const target = new Headers();
		for (const cookie of state.cookies) target.append('Set-Cookie', cookie);
		// A refused step-up: the session is kept, and the page says why (it would be lost on `next`).
		const refused = params.has(CLAVIX_PARAMS.error)
			? clavixNoticeOf(params)
			: null;
		if (!refused) throw redirect(next, { headers: target });
		return {
			headers: target,
			notice: refused,
			startHref: startHrefOf(
				context.paths.start,
				params.has('next') ? next : null,
			),
			next,
			endSessionUrl: null,
		};
	}
	// The issuer is down: the cookie is kept, and a new sign-in would fail too.
	if (state.unreachable) {
		return {
			headers,
			notice: { kind: 'down', reference: null },
			startHref: startHrefOf(
				context.paths.start,
				params.has('next') ? next : null,
			),
			next,
			endSessionUrl: null,
		};
	}
	if (state.has) headers.append('Set-Cookie', await context.clearCookie());
	const signedOut = context.signedOut.read(request);
	if (signedOut) {
		headers.append('Set-Cookie', context.signedOut.clear());
		const query = new URLSearchParams({ [CLAVIX_PARAMS.signedOut]: '1' });
		const back = params.has('next') ? next : signedOut.next;
		if (back !== null) query.set('next', back);
		throw redirect(`${context.paths.signIn}?${query}`, { headers });
	}
	const notice = clavixNoticeOf(params);
	const startHref = startHrefOf(
		context.paths.start,
		params.has('next') ? next : null,
	);
	const speaks =
		notice !== null ||
		options.otherMethods === true ||
		(options.speakingParams ?? []).some((name) => params.has(name));
	if (!speaks) throw redirectDocument(startHref, { headers });
	return {
		headers,
		notice,
		startHref,
		next,
		endSessionUrl:
			notice?.kind === 'signed-out' ? await context.endSessionUrl() : null,
	};
}

/** What the request of a page with no session gets for an ended one: a redirect to sign-in for a GET or HEAD, a 401 JSON `session-expired` otherwise. */
export function expiredAnswerOf(
	signInPath: string,
	request: Request,
): Response {
	if (request.method === 'GET' || request.method === 'HEAD') {
		const query = new URLSearchParams({
			next: safeNext(nextOf(request.url)),
			[CLAVIX_PARAMS.expired]: '1',
		});
		return redirect(`${signInPath}?${query}`);
	}
	return Response.json({ code: 'session-expired' }, { status: 401 });
}

/** The issuer's `end-session` address for the signed-out page. With no `id_token_hint` (the tokens are gone), Clavix shows its own confirmation page before it ends anything. */
export function endSessionUrlOf(settings: {
	readonly issuer: string;
	readonly clientId: string;
	readonly postLogoutRedirectUri?: string | undefined;
}): string {
	const url = new URL(`${settings.issuer.replace(/\/+$/, '')}/end-session`);
	url.searchParams.set('client_id', settings.clientId);
	if (settings.postLogoutRedirectUri) {
		url.searchParams.set(
			'post_logout_redirect_uri',
			settings.postLogoutRedirectUri,
		);
	}
	return url.toString();
}
