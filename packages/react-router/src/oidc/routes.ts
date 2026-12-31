import { redirect } from 'react-router';
import type { ProviderLike } from '../context';
import { siteCheck } from '../errors/same-site';
import { sitePath } from '../session/model/site-path';
import { isPrefetch, refusedPrefetch } from './ahead';
import type { OidcClient } from './client';
import { OidcError } from './errors';
import { isForeignSubrequest, refusedForeign } from './foreign';
import { type SignInLimit, signInRefusal } from './limit';

type Args = {
	readonly request: Request;
	/** The loader's own `context`; a `limit` reads the visitor's address from it. */
	readonly context?: ProviderLike | undefined;
};

/** Runs before a route does its work: throw a `Response` or `data()` to refuse. */
type Guard = (request: Request) => void | Promise<void>;

/** Options of {@link signInRoute}. */
export interface SignInRouteOptions {
	/** Runs first, e.g. to refuse a host the sign-in must not be served on. */
	readonly guard?: Guard | undefined;
	/**
	 * Counts each start by the visitor's address, before any call to the issuer.
	 * A prefetch is not counted, nor is a request another site made other than by
	 * navigating (an image, a frame), which gets an empty 403. The loader then
	 * needs its whole args, `context` included.
	 */
	readonly limit?: SignInLimit | undefined;
	/**
	 * Answers a start the `limit` refused. It gets the `rate-limited` `OidcError`,
	 * whose `headers` hold `Retry-After`. By default: an empty 429 with those headers.
	 */
	readonly onLimited?:
		| ((error: OidcError) => Response | Promise<Response>)
		| undefined;
}

/**
 * The sign-in route module: a `loader` that redirects to the issuer (`?next=`
 * is kept, through `safeNext`). A prefetch is refused with a 503: a sign-in
 * starts on a click only. With a `limit`, a visitor over it gets a 429.
 *
 * @example
 * // app/routes/sign-in.ts
 * const route = signInRoute(oidc);
 * export const loader = route.loader;
 */
export function signInRoute(
	oidc: Pick<OidcClient, 'signIn'>,
	options: SignInRouteOptions = {},
): { loader: (args: Args) => Promise<Response> } {
	return {
		async loader({ request, context }) {
			await options.guard?.(request);
			// A hovered link must not push a request or set a flow cookie.
			if (isPrefetch(request)) return refusedPrefetch();
			if (!options.limit) return oidc.signIn(request);
			// Refused before it is counted: another site spends nobody's budget.
			if (isForeignSubrequest(request)) return refusedForeign();
			const limited = await signInRefusal(options.limit, context, 'start');
			if (!limited) return oidc.signIn(request);
			if (options.onLimited) return options.onLimited(limited);
			return new Response(null, { status: 429, headers: limited.headers });
		},
	};
}

/** Options of {@link callbackRoute}. */
export interface CallbackRouteOptions {
	/** Runs first. */
	readonly guard?: Guard | undefined;
	/**
	 * Counts, by the visitor's address, each callback that matches a sign-in this
	 * browser started, before any call to the issuer. A refused one is a
	 * `rate-limited` `OidcError`, answered like any other, and keeps the challenge
	 * cookie and the code. The loader then needs its whole args, `context`
	 * included. A client wrapped around `oidcClient`'s must forward `callback`'s
	 * second argument.
	 */
	readonly limit?: SignInLimit | undefined;
	/**
	 * Answers a refused sign-in. It gets the `OidcError` and must put its
	 * `headers` on the response (they clear the spent challenge cookie).
	 * By default the browser is redirected to `errorPath` with `?sign-in-error=<code>`.
	 */
	readonly onError?:
		| ((error: OidcError) => Response | Promise<Response>)
		| undefined;
	/** Where the default answer redirects: a path of this site with no query or fragment (`TypeError` otherwise). `'/'` by default. */
	readonly errorPath?: string | undefined;
}

/**
 * The redirect route: a `loader` that finishes the sign-in (302 to `next`, token
 * cookie set). An `OidcError` is answered, never thrown, with the cookie that
 * clears the spent challenge; any other error is thrown.
 *
 * @example
 * // app/routes/auth.callback.ts
 * const route = callbackRoute(oidc, { errorPath: '/sign-in/failed' });
 * export const loader = route.loader;
 */
export function callbackRoute(
	oidc: Pick<OidcClient, 'callback'>,
	options: CallbackRouteOptions = {},
): { loader: (args: Args) => Promise<Response> } {
	const errorPath = sitePath(options.errorPath ?? '/', {
		label: 'callbackRoute(): errorPath',
	});
	const refuse = (error: OidcError) => {
		if (options.onError) return options.onError(error);
		return redirect(
			`${errorPath}?${new URLSearchParams({ 'sign-in-error': error.code })}`,
			{ headers: error.headers },
		);
	};
	return {
		async loader({ request, context }) {
			await options.guard?.(request);
			const { limit } = options;
			let checked = false;
			let thrown: { readonly error: unknown } | undefined;
			const beforeExchange =
				limit &&
				(async () => {
					checked = true;
					try {
						return await signInRefusal(limit, context, 'callback');
					} catch (error) {
						thrown = { error };
						throw error;
					}
				});
			let response: Response;
			try {
				response = await (beforeExchange
					? oidc.callback(request, { beforeExchange })
					: oidc.callback(request));
			} catch (error) {
				// What the limit's own store throws is not a refusal.
				if (thrown?.error === error) throw error;
				if (!(error instanceof OidcError)) throw error;
				return refuse(error);
			}
			// A sign-in that finished without the check ran unlimited: say so.
			if (limit && !checked) {
				throw new Error(
					'sign-in limit: the client never ran it; a wrapper of callback must forward the second argument',
				);
			}
			return response;
		},
	};
}

/** Options of {@link signOutRoute}. */
export interface SignOutRouteOptions {
	/** Runs first, on the action and on the loader. */
	readonly guard?: Guard | undefined;
	/** The app's own origin, required behind a TLS-terminating proxy (see `requireSameSite`). */
	readonly origin?: string | (() => string | undefined) | undefined;
	/** Where a GET on the route goes: a path of this site (`TypeError` otherwise). `'/'` by default. */
	readonly redirectTo?: string | undefined;
}

/**
 * The sign-out route module: an `action` that refuses a cross-site request,
 * then calls `logout`: the cookie is cleared (and the tokens revoked with
 * `revokeOnLogout`), then the browser goes to the issuer's
 * `end_session_endpoint` (with `id_token_hint` and `post_logout_redirect_uri`)
 * when discovery announces one, else to `postLogoutRedirectUri` or `/`: the
 * local session alone ends. A GET only redirects, so a link or an image cannot
 * sign the user out.
 *
 * @example
 * // app/routes/sign-out.ts
 * const route = signOutRoute(oidc);
 * export const action = route.action;
 * export const loader = route.loader;
 */
export function signOutRoute(
	oidc: Pick<OidcClient, 'logout'>,
	options: SignOutRouteOptions = {},
): {
	action: (args: Args) => Promise<Response>;
	loader: (args: Args) => Promise<Response>;
} {
	const sameSite = siteCheck(options.origin);
	const redirectTo = sitePath(options.redirectTo ?? '/', {
		label: 'signOutRoute(): redirectTo',
		query: true,
	});
	return {
		async action({ request }) {
			await options.guard?.(request);
			sameSite(request);
			return oidc.logout(request);
		},
		async loader({ request }) {
			await options.guard?.(request);
			return redirect(redirectTo);
		},
	};
}
