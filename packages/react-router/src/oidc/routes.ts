import { redirect } from 'react-router';
import { siteCheck } from '../errors/same-site';
import { OidcError } from './errors';
import type { OidcClient } from './oidc';

type Args = { readonly request: Request };

/** Runs before a route does its work: throw a `Response` or `data()` to refuse. */
type Guard = (request: Request) => void | Promise<void>;

/** Options of {@link signInRoute}. */
export interface SignInRouteOptions {
	/** Runs first, e.g. to refuse a host the sign-in must not be served on. */
	readonly guard?: Guard | undefined;
}

/**
 * The sign-in route module: a `loader` that redirects to the issuer (`?next=`
 * is kept, through `safeNext`).
 *
 * @example
 * // app/routes/sign-in.ts
 * export const { loader } = signInRoute(oidc);
 */
export function signInRoute(
	oidc: Pick<OidcClient, 'signIn'>,
	options: SignInRouteOptions = {},
): { loader: (args: Args) => Promise<Response> } {
	return {
		async loader({ request }) {
			await options.guard?.(request);
			return oidc.signIn(request);
		},
	};
}

/** Options of {@link callbackRoute}. */
export interface CallbackRouteOptions {
	/** Runs first. */
	readonly guard?: Guard | undefined;
	/**
	 * Answers a refused sign-in. It gets the `OidcError` and must put its
	 * `headers` on the response (they clear the spent challenge cookie).
	 * By default the browser is redirected to `errorPath` with `?sign-in-error=<code>`.
	 */
	readonly onError?:
		| ((error: OidcError) => Response | Promise<Response>)
		| undefined;
	/** Where the default answer redirects. `'/'` by default. */
	readonly errorPath?: string | undefined;
}

/**
 * The redirect route: a `loader` that finishes the sign-in (302 to `next`, token
 * cookie set). An `OidcError` is answered, never thrown, with the cookie that
 * clears the spent challenge; any other error is thrown.
 *
 * @example
 * // app/routes/auth.callback.ts
 * export const { loader } = callbackRoute(oidc, { errorPath: '/sign-in/failed' });
 */
export function callbackRoute(
	oidc: Pick<OidcClient, 'callback'>,
	options: CallbackRouteOptions = {},
): { loader: (args: Args) => Promise<Response> } {
	const errorPath = options.errorPath ?? '/';
	return {
		async loader({ request }) {
			await options.guard?.(request);
			try {
				return await oidc.callback(request);
			} catch (error) {
				if (!(error instanceof OidcError)) throw error;
				if (options.onError) return options.onError(error);
				const target = new URL(errorPath, 'http://app.invalid');
				target.searchParams.set('sign-in-error', error.code);
				return redirect(`${target.pathname}${target.search}`, {
					headers: error.headers,
				});
			}
		},
	};
}

/** Options of {@link signOutRoute}. */
export interface SignOutRouteOptions {
	/** Runs first, on the action and on the loader. */
	readonly guard?: Guard | undefined;
	/** The app's own origin, required behind a TLS-terminating proxy (see `requireSameSite`). */
	readonly origin?: string | (() => string | undefined) | undefined;
	/** Where a GET on the route goes. `'/'` by default. */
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
 * export const { action, loader } = signOutRoute(oidc);
 */
export function signOutRoute(
	oidc: Pick<OidcClient, 'logout'>,
	options: SignOutRouteOptions = {},
): {
	action: (args: Args) => Promise<Response>;
	loader: (args: Args) => Promise<Response>;
} {
	const sameSite = siteCheck(options.origin);
	return {
		async action({ request }) {
			await options.guard?.(request);
			sameSite(request);
			return oidc.logout(request);
		},
		async loader({ request }) {
			await options.guard?.(request);
			return redirect(options.redirectTo ?? '/');
		},
	};
}
