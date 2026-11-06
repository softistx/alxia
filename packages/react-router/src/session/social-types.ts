import type { SessionCookies } from './cookies';
import type { FlowKind } from './social-flow';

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
	| {
			/**
			 * A link flow's success: the provider is attached to the signed-in
			 * account and no session is opened. Lands on `returnTo` (checked), else
			 * the kept one when not `/`, else `paths.linked`, with `?social=linked`.
			 */
			readonly kind: 'linked';
			readonly returnTo?: string | null | undefined;
	  }
	| {
			/**
			 * A refusal. Lands with `?error=<code>`; `params` (for example the API's
			 * `{ minutes: 5, retryAfter: 300 }` for a throttled callback) are added
			 * beside it as query parameters so the page can word a wait. A key equal
			 * to `errorParam` or `socialParam` is ignored; `undefined` values are left out.
			 */
			readonly kind: 'error';
			readonly code: string;
			readonly params?:
				| Readonly<Record<string, string | number | boolean | undefined>>
				| undefined;
	  };

/** Which flow a callback belongs to. */
export type SocialFlowKind = FlowKind;

/** What `linkStart` is called with, and `start` too. */
export interface SocialStartContext<C = unknown> {
	readonly request: Request;
	readonly context: C | undefined;
	readonly returnTo: string;
}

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
	start(provider: P, ctx: SocialStartContext<C>): Promise<SocialStart>;
	/**
	 * The app's call that starts linking a provider to the signed-in account.
	 * Optional: without it `link` is a 404. It runs for anyone who opens the
	 * URL, so it is the app's to refuse a guest or a stale proof (the API's link
	 * start does too, and may ask a fresh one): catch that here and throw the
	 * sign-in or step-up redirect; nothing is kept then. The flow kind rides in a
	 * cookie the visitor can edit and only picks the landing: the API must bind
	 * the flow to its kind and its user.
	 */
	linkStart?(provider: P, ctx: SocialStartContext<C>): Promise<SocialStart>;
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
			/** Which flow the cookie started: `'link'` from `link`, `'signIn'` from `start` or a cookie written before links existed. */
			readonly kind: SocialFlowKind;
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
		/** Where a link flow lands (a `linked` outcome or an error): the outcome's `returnTo`, else the kept one when not `/`, else `paths.linked`, else `/`. */
		readonly linked?: string | undefined;
		/** The prefix of the two routes, and the flow cookie's `Path`. `/auth` by default. */
		readonly base?: string | undefined;
	};
	/** The error code's query parameter on the sign-in page, and on the link landing for a link flow's error. `'error'` by default. */
	readonly errorParam?: string | undefined;
	/** The state parameter of a `linked` landing (`?social=linked`). `'social'` by default. */
	readonly socialParam?: string | undefined;
	/** The code sent to the sign-in page when the flow cookie is missing. `'flow_missing'` by default. */
	readonly missingFlowCode?: string | undefined;
	/** The code on the link landing when `link` refuses a request whose `Sec-Fetch-Site` is any value but `same-origin` and `none` (`cross-site`, `same-site`…). It lands on the kept `?next`, else `paths.linked`, `/` by default. With no header the guard cannot tell and the link goes on. `'social_cross_site'` by default. */
	readonly crossSiteCode?: string | undefined;
}

export interface SocialRoutes<C = unknown> {
	/** The loader of `/auth/:provider`. */
	start(args: SocialArgs<C>): Promise<Response>;
	/** The loader of `/auth/:provider/link`; a 404 when `linkStart` is not given. */
	link(args: SocialArgs<C>): Promise<Response>;
	/** The loader of `/auth/:provider/callback`, for both flows. */
	callback(args: SocialArgs<C>): Promise<Response>;
	/** The flow cookie's name as sent. */
	readonly flowCookieName: string;
}
