import { challengeCleared, type SessionCookies } from './cookies';
import { secondFactorPath } from './model/paths';
import { safeNext } from './model/safe-next';
import { sitePath } from './model/site-path';
import {
	isCookieName,
	millisOf,
	readCookie,
	serializeCookie,
} from './serialize';

/** What a social sign-in route handler is called with: the loader's arguments, as far as the helper reads them. */
export interface SocialArgs<C = unknown> {
	readonly request: Request;
	readonly params: { readonly provider?: string | undefined };
	readonly context?: C | undefined;
}

/** What the API's `socialSignInStart` answered: where the provider's page is, and the flow token to keep until it calls back. */
export interface SocialStart {
	readonly url: string;
	readonly flow: string;
}

/** What `complete` is given: the whole callback URL (the provider's `code` and `state` are in its query), and the flow token kept at the start. */
export interface SocialCompleteInput<P extends string = string> {
	readonly provider: P;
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

export interface SocialRoutesOptions<C = unknown, P extends string = string> {
	/** The providers the routes answer; any other `:provider` is a 404. */
	readonly providers: readonly P[];
	readonly flowCookie: SocialFlowCookie;
	/** The app's call to `socialSignInStart`. `returnTo` is the request's `?next`, already checked. */
	start(
		provider: P,
		ctx: {
			readonly request: Request;
			readonly context: C | undefined;
			readonly returnTo: string;
		},
	): Promise<SocialStart>;
	/** The app's call to `socialSignInComplete`. */
	complete(
		input: SocialCompleteInput<P>,
		ctx: {
			readonly request: Request;
			readonly context: C | undefined;
			/**
			 * The `returnTo` `start` was given (the checked `?next`), kept in the
			 * flow cookie; `/` when there was none or the cookie predates it. A
			 * `session` or `secondFactor` outcome with no `returnTo` of its own
			 * lands on it.
			 */
			readonly returnTo: string;
		},
	): Promise<SocialOutcome>;
	/**
	 * The app's `sessionCookies(…)`, as `signInFlow` takes them. A second
	 * factor needs its challenge helpers; without them it is an error outcome.
	 */
	readonly cookies: SessionCookies<boolean>;
	/** The code sent to the sign-in page for a session with no token or a missing, unreadable or past end, or a second factor the app cannot keep. `'invalid_session'` by default. */
	readonly invalidSessionCode?: string | undefined;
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

/** Marks a flow cookie value that carries the return path: `r1.<base64url path>.<flow>`. */
const RETURN_MARK = 'r1.';

/** The flow cookie's value: the bare flow token, or the flow token behind its return path when that is not `/`. */
function packFlow(flow: string, returnTo: string): string {
	if (returnTo === '/') return flow;
	const path = Buffer.from(returnTo, 'utf8').toString('base64url');
	return `${RETURN_MARK}${path}.${flow}`;
}

/** Reads `packFlow` back; a cookie written before the return path existed is the flow token whole. The path is checked again. */
function unpackFlow(value: string): { flow: string; returnTo: string } {
	if (value.startsWith(RETURN_MARK)) {
		const end = value.indexOf('.', RETURN_MARK.length);
		if (end > RETURN_MARK.length) {
			const path = Buffer.from(
				value.slice(RETURN_MARK.length, end),
				'base64url',
			).toString('utf8');
			return { flow: value.slice(end + 1), returnTo: safeNext(path) };
		}
	}
	return { flow: value, returnTo: '/' };
}

const found = (location: string, cookies: readonly string[]): Response => {
	const headers = new Headers({ location });
	for (const cookie of cookies) headers.append('set-cookie', cookie);
	return new Response(null, { status: 302, headers });
};

/** The flow cookie's checked name (prefixed when secure), lifetime and flag. */
function flowCookieOf(flowCookie: SocialFlowCookie): {
	readonly name: string;
	readonly seconds: number;
	readonly secure: boolean;
} {
	const { secure, seconds = 600 } = flowCookie;
	const baseName = flowCookie.name ?? 'social_flow';
	if (!isCookieName(baseName) || /^__(?:Host|Secure)-/.test(baseName)) {
		throw new TypeError(
			`socialRoutes(): flowCookie.name ${JSON.stringify(baseName)} must be an RFC 6265 cookie name with no __Secure- or __Host- prefix (the package adds __Secure- when secure is true).`,
		);
	}
	if (!Number.isFinite(seconds) || seconds <= 0) {
		throw new TypeError(
			`socialRoutes(): flowCookie.seconds must be a finite number above 0; got ${seconds}.`,
		);
	}
	return { name: `${secure ? '__Secure-' : ''}${baseName}`, seconds, secure };
}

/** What `landOutcome` reads: data and the two closures that build a response. */
interface LandContext {
	readonly cookies: SessionCookies<boolean>;
	readonly secondFactor: string;
	readonly clear: () => string;
	readonly failed: (code: string) => Response;
	readonly invalid: string;
}

/** Where a `complete` outcome leads; the flow cookie is cleared on each. */
function landOutcome(
	ctx: LandContext,
	outcome: SocialOutcome,
	kept: string,
): Response {
	const { cookies, clear, failed, invalid } = ctx;
	if (outcome.kind === 'error') return failed(outcome.code);
	if (outcome.kind === 'session') {
		// A session with no token or no readable, future end would be set and dead at once.
		if (
			!outcome.token ||
			!outcome.expiresAt ||
			millisOf(outcome.expiresAt) <= Date.now()
		) {
			return failed(invalid);
		}
		return found(safeNext(outcome.returnTo || kept), [
			clear(),
			cookies.commit(outcome.token, outcome.expiresAt),
			...challengeCleared(cookies),
		]);
	}
	if (!outcome.challenge || !cookies.commitChallenge) return failed(invalid);
	return found(
		secondFactorPath(safeNext(outcome.returnTo || kept), ctx.secondFactor),
		[clear(), cookies.commitChallenge(outcome.challenge, outcome.expiresAt)],
	);
}

/**
 * The two routes of a social sign-in for a BFF that keeps the API's session
 * token in its own cookie: `start` redirects to the provider with a flow
 * cookie (`HttpOnly`, `SameSite=Lax`, short-lived), `callback` hands the full
 * callback URL and that cookie to the app's `complete`, clears the cookie on
 * every outcome it lands (a `complete` that throws leaves it to expire) and
 * lands the outcome (on the `?next` `start` checked, unless the outcome has its
 * own `returnTo`, which rides in the flow cookie): a session, the second-factor page or the sign-in page
 * with an error code. The GraphQL calls stay the app's.
 *
 * @example
 * export const social = socialRoutes({
 * 	providers: ['google', 'github'],
 * 	flowCookie: { secure: !import.meta.env.DEV },
 * 	start: (provider, { returnTo }) => api.socialSignInStart({ provider, returnTo }),
 * 	complete: (input) => api.socialSignInComplete(input),
 * 	cookies,
 * });
 * // routes/auth.$provider.tsx:          export const loader = social.start;
 * // routes/auth.$provider.callback.tsx: export const loader = social.callback;
 */
export function socialRoutes<C = unknown, P extends string = string>(
	options: SocialRoutesOptions<C, P>,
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
	const { name, seconds, secure } = flowCookieOf(options.flowCookie);
	const errorParam = options.errorParam ?? 'error';
	const missing = options.missingFlowCode ?? 'flow_missing';
	const providers = new Set<string>(options.providers);
	const clear = () =>
		serializeCookie(name, '', { maxAge: 0, path: base, secure });
	const failed = (code: string) => {
		const url = new URLSearchParams({ [errorParam]: code });
		return found(`${signIn}?${url}`, [clear()]);
	};
	const land: LandContext = {
		cookies: options.cookies,
		secondFactor,
		clear,
		failed,
		invalid: options.invalidSessionCode ?? 'invalid_session',
	};
	const providerOf = (args: SocialArgs<C>): P => {
		const provider = args.params.provider;
		if (provider === undefined || !providers.has(provider)) {
			throw new Response('Not Found', { status: 404 });
		}
		return provider as P;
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
				context: args.context,
				returnTo,
			});
			const keep = serializeCookie(name, packFlow(started.flow, returnTo), {
				maxAge: seconds,
				path: base,
				secure,
			});
			return found(started.url, [keep]);
		},
		async callback(args) {
			const provider = providerOf(args);
			const raw = readCookie(args.request, name);
			if (raw === null) return failed(missing);
			const { flow, returnTo } = unpackFlow(raw);
			const outcome = await options.complete(
				{ provider, callbackUrl: args.request.url, flow },
				{ request: args.request, context: args.context, returnTo },
			);
			return landOutcome(land, outcome, returnTo);
		},
	};
}
