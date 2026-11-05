import { secondFactorPath } from './model/paths';
import { safeNext } from './model/safe-next';
import { sitePath } from './model/site-path';
import { readCookie, serializeCookie } from './serialize';

/** What a social sign-in route handler is called with: the loader's arguments, as far as the helper reads them. */
export interface SocialArgs<C = unknown> {
	readonly request: Request;
	readonly params: { readonly provider?: string | undefined };
	readonly context?: C;
}

/** What the API's `socialSignInStart` answered: where the provider's page is, and the flow token to keep until it calls back. */
export interface SocialStart {
	readonly url: string;
	readonly flow: string;
}

/** What `complete` is given: the whole callback URL (the provider's `code` and `state` are in its query), and the flow token kept at the start. */
export interface SocialCompleteInput {
	readonly provider: string;
	readonly callbackUrl: string;
	readonly flow: string;
}

/** What the API's `socialSignInComplete` came to. */
export type SocialOutcome =
	| {
			readonly kind: 'session';
			readonly token: string;
			readonly expiresAt: string | Date;
			/** A path of this site to land on; anything else is `/`. */
			readonly returnTo?: string | null | undefined;
	  }
	| {
			readonly kind: 'secondFactor';
			readonly challenge: string;
			readonly expiresAt?: string | Date | null | undefined;
			readonly returnTo?: string | null | undefined;
	  }
	| { readonly kind: 'error'; readonly code: string };

/** The cookie that keeps the flow token between the start and the callback. */
export interface SocialFlowCookie {
	/** Base name; `__Secure-` is added when `secure`. `'social_flow'` by default. */
	readonly name?: string | undefined;
	/** Seconds the flow may take. 600 by default. */
	readonly seconds?: number | undefined;
	/** The app is served over HTTPS. Required, never read from the environment. */
	readonly secure: boolean;
}

export interface SocialRoutesOptions<C = unknown> {
	/** The providers the routes answer; any other `:provider` is a 404. */
	readonly providers: readonly string[];
	readonly flowCookie: SocialFlowCookie;
	/** The app's call to `socialSignInStart`. `returnTo` is the request's `?next`, already checked. */
	start(
		provider: string,
		ctx: {
			readonly request: Request;
			readonly context: C;
			readonly returnTo: string;
		},
	): Promise<SocialStart>;
	/** The app's call to `socialSignInComplete`. */
	complete(
		input: SocialCompleteInput,
		ctx: { readonly request: Request; readonly context: C },
	): Promise<SocialOutcome>;
	/** A `Set-Cookie` value keeping the API session; usually `cookies.commit`. */
	commitSession(token: string, expiresAt: string | Date): string;
	/** A `Set-Cookie` value keeping the second-factor challenge; usually `cookies.commitChallenge`. */
	commitChallenge(challenge: string, expiresAt?: string | Date | null): string;
	readonly paths?: {
		/** Where a second factor goes on. `/sign-in/second-factor` by default. */
		readonly secondFactor?: string | undefined;
		/** Where an error goes. `/sign-in` by default. */
		readonly signIn?: string | undefined;
		/** The prefix of the two routes, and the flow cookie's `Path`. `/auth` by default. */
		readonly base?: string | undefined;
	};
	/** The error code's query parameter on the sign-in page. `'error'` by default. */
	readonly errorParam?: string | undefined;
	/** The code sent to the sign-in page when the flow cookie is missing. `'flow_missing'` by default. */
	readonly missingFlowCode?: string | undefined;
}

export interface SocialRoutes<C = unknown> {
	/** The loader of `/auth/:provider`. */
	start(args: SocialArgs<C>): Promise<Response>;
	/** The loader of `/auth/:provider/callback`. */
	callback(args: SocialArgs<C>): Promise<Response>;
	/** The flow cookie's name as sent. */
	readonly flowCookieName: string;
}

const found = (location: string, cookies: readonly string[]): Response => {
	const headers = new Headers({ location });
	for (const cookie of cookies) headers.append('set-cookie', cookie);
	return new Response(null, { status: 302, headers });
};

/**
 * The two routes of a social sign-in for a BFF that keeps the API's session
 * token in its own cookie: `start` redirects to the provider with a flow
 * cookie (`HttpOnly`, `SameSite=Lax`, short-lived), `callback` hands the full
 * callback URL and that cookie to the app's `complete`, clears the cookie and
 * lands the outcome: a session, the second-factor page or the sign-in page
 * with an error code. The GraphQL calls stay the app's.
 *
 * @example
 * export const social = socialRoutes({
 * 	providers: ['google', 'github'],
 * 	flowCookie: { secure: !import.meta.env.DEV },
 * 	start: (provider, { returnTo }) => api.socialSignInStart({ provider, returnTo }),
 * 	complete: (input) => api.socialSignInComplete(input),
 * 	commitSession: cookies.commit,
 * 	commitChallenge: cookies.commitChallenge,
 * });
 * // routes/auth.$provider.tsx:          export const loader = social.start;
 * // routes/auth.$provider.callback.tsx: export const loader = social.callback;
 */
export function socialRoutes<C = unknown>(
	options: SocialRoutesOptions<C>,
): SocialRoutes<C> {
	const base = sitePath(options.paths?.base ?? '/auth', {
		label: 'socialRoutes(): paths.base',
	});
	const secondFactor = sitePath(
		options.paths?.secondFactor ?? '/sign-in/second-factor',
		{ label: 'socialRoutes(): paths.secondFactor' },
	);
	const signIn = sitePath(options.paths?.signIn ?? '/sign-in', {
		label: 'socialRoutes(): paths.signIn',
	});
	const { secure, seconds = 600 } = options.flowCookie;
	const name = `${secure ? '__Secure-' : ''}${options.flowCookie.name ?? 'social_flow'}`;
	const errorParam = options.errorParam ?? 'error';
	const missing = options.missingFlowCode ?? 'flow_missing';
	const providers = new Set(options.providers);
	const keep = (flow: string) =>
		serializeCookie(name, flow, { maxAge: seconds, path: base, secure });
	const clear = () =>
		serializeCookie(name, '', { maxAge: 0, path: base, secure });
	const failed = (code: string) => {
		const url = new URLSearchParams({ [errorParam]: code });
		return found(`${signIn}?${url}`, [clear()]);
	};
	const providerOf = (args: SocialArgs<C>): string => {
		const provider = args.params.provider;
		if (provider === undefined || !providers.has(provider)) {
			throw new Response('Not Found', { status: 404 });
		}
		return provider;
	};

	return {
		flowCookieName: name,
		async start(args) {
			const provider = providerOf(args);
			const returnTo = safeNext(
				new URL(args.request.url).searchParams.get('next'),
			);
			const started = await options.start(provider, {
				request: args.request,
				context: args.context as C,
				returnTo,
			});
			return found(started.url, [keep(started.flow)]);
		},
		async callback(args) {
			const provider = providerOf(args);
			const flow = readCookie(args.request, name);
			if (flow === null) return failed(missing);
			const outcome = await options.complete(
				{ provider, callbackUrl: args.request.url, flow },
				{ request: args.request, context: args.context as C },
			);
			if (outcome.kind === 'error') return failed(outcome.code);
			if (outcome.kind === 'session') {
				return found(safeNext(outcome.returnTo), [
					clear(),
					options.commitSession(outcome.token, outcome.expiresAt),
				]);
			}
			return found(secondFactorPath(safeNext(outcome.returnTo), secondFactor), [
				clear(),
				options.commitChallenge(outcome.challenge, outcome.expiresAt),
			]);
		},
	};
}
