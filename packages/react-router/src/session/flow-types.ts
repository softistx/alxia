import type { data } from 'react-router';
import type { ApiErrorLike } from '../errors/api-error';
import type { ApiErrors } from '../errors/api-errors';
import type { JsonActions } from '../errors/json-actions';
import type { SessionCookies } from './cookies';
import type { SecondFactorKind, SignInPaths, SignInStatus } from './model';

/**
 * What a sign-in step answers, in `@softistx/janus`'s words. An app maps its
 * API's enums to it, once: `SIGNED_IN` to `signedIn`, `SECOND_FACTOR` to
 * `secondFactor`, and anything else (such as a `LINKED`) to `other`.
 */
export type SignInAnswer =
	| {
			readonly status: 'signedIn';
			readonly token: string;
			readonly expiresAt: string | Date;
	  }
	| {
			readonly status: 'secondFactor';
			/** A secret: it goes in the challenge cookie, never in a URL. */
			readonly challenge: string;
			readonly expiresAt?: string | Date | null | undefined;
	  }
	| { readonly status: 'other' };

/**
 * What a sign-in form's action answers when it stays on the page. A refusal
 * with `reason: 'throttled'` (a code asked too often) also carries
 * `throttled: true` and, when the API gives the seconds, `retryAfter`, so a
 * verification-code field can lock itself for the wait.
 */
export type SignInFormError<T = object> = T & {
	formError: string;
	/** The API held the step back for asking too often (`reason: 'throttled'`). */
	throttled?: true;
	/** A throttled step: the seconds to wait (a whole number from 0), when the API says. */
	retryAfter?: number;
};

/**
 * A `refused` answer with data of its own: `message` is the form's message
 * (`formError`), `fields` reach the answer beside it (tries left, a wait).
 * `formError` always wins, and so do `throttled` and `retryAfter` when the
 * flow sets them.
 */
export interface SignInRefusal<F extends object> {
	readonly message: string;
	readonly fields: F;
}

/** What `signInStep` takes beside the step to run. */
export interface SignInStepOptions<
	L extends string,
	T extends object,
	F extends object = Record<never, never>,
	C = unknown,
> {
	readonly request: Request;
	readonly language: L;
	readonly next: string;
	/** Fields every refusal carries. */
	readonly extra: T;
	/**
	 * Answers an error before the default message: a redirect, a richer
	 * message, or a message with typed `fields` of its own.
	 */
	readonly refused?:
		| ((
				error: ApiErrorLike,
		  ) => Response | string | SignInRefusal<F> | undefined)
		| undefined;
	/** The caller context handed to `revoke` when the answer replaces a session. */
	readonly context?: C | undefined;
}

/** The codes the flow tells apart; `@softistx/janus`'s by default. */
export interface SignInCodes {
	/** A wrong code that may leave tries (`'CODE_INVALID'`). */
	readonly invalidCode?: string | undefined;
	/** The codes that end the challenge (`TOKEN_UNKNOWN`, `TOKEN_SPENT`, `TOKEN_EXPIRED`). */
	readonly challengeOver?: readonly string[] | undefined;
}

export interface SignInFlowBaseOptions<L extends string, C = undefined> {
	/** The app's `createApiErrors` instance. */
	readonly errors: ApiErrors<L>;
	/** The app's `jsonActions({ origin })`, so a body is read with the same CSRF check. */
	readonly json: JsonActions;
	/**
	 * Ends a session at the API (the app's sign-out mutation); a failure is
	 * ignored. `context` is the caller context the step was given (`C`): the
	 * visitor's resolved address and language, say, which a bare `Request`
	 * cannot carry. `undefined` when the step got none.
	 */
	revoke(
		token: string,
		request: Request,
		context: C | undefined,
	): Promise<unknown>;
	/** The sign-in pages' paths; `SIGN_IN_PATHS` by default. */
	readonly paths?: Partial<SignInPaths> | undefined;
	/**
	 * `Set-Cookie` values a new session and a sign-out also clear, such as an
	 * app's per-account preferences.
	 */
	readonly clear?: (() => readonly string[]) | undefined;
	/** What a sign-in says when the API cannot be reached; `errors.unavailableMessage` by default. */
	readonly unavailable?: ((language: L) => string) | undefined;
	readonly codes?: SignInCodes | undefined;
	/**
	 * The query key a sign-in redirect adds (as `?expired=1`) when the request
	 * carried a session cookie, to say the session ended. Off by default.
	 */
	readonly endedParam?: string | undefined;
}

/**
 * The options of a flow with a second factor: the cookies carry the
 * challenge (`sessionCookies({ challenge })`) and `attemptsLeft` words the
 * tries left.
 */
export interface SignInFlowOptions<L extends string, C = undefined>
	extends SignInFlowBaseOptions<L, C> {
	readonly cookies: SessionCookies<true>;
	/** A refused code's tries left, worded ("3 tries left"). */
	attemptsLeft(count: number, language: L): string;
	/**
	 * A throttled refusal's wait, worded ("too many tries, wait 14 min"):
	 * `minutes` is `retryAfter` rounded up (at least 1), `undefined` when the
	 * API sent none. English or French by default, by `language`.
	 */
	throttled?:
		| ((minutes: number | undefined, language: L) => string)
		| undefined;
}

/**
 * The options of a flow with no second factor: cookies built without
 * `challenge` and no `attemptsLeft`. The flow then offers no second-factor
 * step.
 */
export interface SignInFlowWithoutSecondFactorOptions<
	L extends string,
	C = undefined,
> extends SignInFlowBaseOptions<L, C> {
	readonly cookies: SessionCookies<false>;
	readonly attemptsLeft?: undefined;
}

/** A form step's answer when it stays on the page: the form's message, with a status. */
export type SignInStayed<T extends object> = ReturnType<
	typeof data<SignInFormError<T>>
>;

/** The members of a flow built with a second factor, on top of the common ones. */
export interface SecondFactorSteps<L extends string> {
	/** A refused code's tries left, worded (the `attemptsLeft` option). */
	attemptsLeft(count: number, language: L): string;
	/**
	 * A refused code's message with the tries left; `undefined` when the
	 * challenge is over (sign in again). With no try left, `whenNone` is
	 * added to the message instead, when given.
	 */
	codeRefusal(
		error: ApiErrorLike,
		language: L,
		whenNone?: string,
	): string | undefined;
	/** The code a second-factor page posted, with how it is given; a 400 otherwise. */
	readCodeInput(
		request: Request,
	): Promise<{ kind: SecondFactorKind; code: string }>;
	/** The code against the challenge: `confirm` for an issued code, `recover` for a recovery code. */
	codeStep(
		input: { readonly kind: SecondFactorKind; readonly code: string },
		challenge: string,
		steps: {
			confirm(challenge: string, code: string): Promise<SignInAnswer>;
			recover(challenge: string, code: string): Promise<SignInAnswer>;
		},
	): Promise<SignInAnswer>;
}

/**
 * The flow `signInFlow` returns. `SignInFlow<L, C>` has a second factor (the
 * default, as before); `SignInFlow<L, C, false>` has none, and no
 * second-factor member (`attemptsLeft`, `codeRefusal`, `readCodeInput`,
 * `codeStep`) is on its type.
 */
export type SignInFlow<
	L extends string,
	C = undefined,
	WithSecondFactor extends boolean = true,
> = SignInFlowBase<L, C, WithSecondFactor> &
	(WithSecondFactor extends true ? SecondFactorSteps<L> : unknown);

export interface SignInFlowBase<
	L extends string,
	C = undefined,
	WithSecondFactor extends boolean = true,
> {
	/** The cookies the flow was built with. */
	readonly cookies: SessionCookies<WithSecondFactor>;
	/** The `createApiErrors` instance the flow was built with. */
	readonly errors: ApiErrors<L>;
	/** The `jsonActions` instance the flow was built with. */
	readonly json: JsonActions;
	/**
	 * The guard every step of the flow that signs in, out, spends or mails
	 * runs first, for an app's own step (a passkey's): a native form post is
	 * redirected back to its page, and a JSON post from another site is a 403
	 * (`Origin` and `Sec-Fetch-Site`, as `readJson` reads them). It reads
	 * headers only. Call it in a POST action, never in a GET callback, which
	 * carries no JSON content type and would be redirected to itself.
	 */
	guard(request: Request): void;
	/** What a sign-in says when the API cannot be reached: the `unavailable` option, else `errors.unavailableMessage`. */
	unavailable(language: L): string;
	/** The `Set-Cookie` values a new session and a sign-out also clear (the `clear` option); none by default. */
	clear(): readonly string[];
	/** The `next` a sign-in page was opened with, safe to redirect to. */
	nextParam(request: Request): string;
	/** The sign-in page, coming back to this request's page, with the session cookie cleared. */
	signInRedirect(request: Request): Response;
	/**
	 * Where an answer leads: signed in, to `next` with the session cookie and
	 * the challenge cleared; a second factor, to its page with the challenge
	 * in its cookie. `null` for any other answer.
	 */
	landing(answer: SignInAnswer, next: string): Response | null;
	/**
	 * `landing`, ending the session the browser held first, when the answer's
	 * status is in `revokeOn` (a new session only, by default).
	 */
	landReplacing(
		answer: SignInAnswer,
		next: string,
		options: {
			readonly request: Request;
			readonly revokeOn?: readonly SignInStatus[] | undefined;
			/** The caller context handed to `revoke`. */
			readonly context?: C | undefined;
		},
	): Promise<Response | null>;
	/**
	 * Runs a sign-in step and redirects where its answer leads. An API
	 * refusal is the form's message with its status; an API it cannot reach
	 * says `unavailable` with a 503.
	 */
	signInStep<T extends object, F extends object = Record<never, never>>(
		run: () => Promise<SignInAnswer>,
		options: SignInStepOptions<L, T, F, C>,
	): Promise<Response | SignInStayed<T & Partial<F>>>;
	/**
	 * Ends the request's session at the API; true when it carried one.
	 * `context` is handed to `revoke`.
	 */
	revokeSession(
		request: Request,
		options?: { readonly context?: C | undefined },
	): Promise<boolean>;
	/**
	 * Revokes the session, clears its cookies and redirects (to the sign-in
	 * page with `?signed-out=1` by default; `to` goes through `safeNext`). It
	 * reads the body as JSON first, so another site cannot sign anyone out.
	 */
	signOut(
		request: Request,
		options?: {
			readonly to?: string | undefined;
			/** The caller context handed to `revoke`. */
			readonly context?: C | undefined;
		},
	): Promise<Response>;
	/**
	 * The viewer `read` finds for the session cookie's token (or `token`):
	 * `null` when the API refuses it with a 401, `undefined` without a cookie
	 * or when the API cannot tell.
	 */
	viewer<V>(
		request: Request,
		read: (token: string) => Promise<V | null>,
		token?: string,
	): Promise<V | null | undefined>;
	/**
	 * The signed-in viewer, else the sign-in redirect (thrown): no cookie, a
	 * 401, or no viewer. Any other failure is thrown through `routeError`.
	 * `headers` set the cookie again when the API moved the session's end.
	 */
	requireViewer<V>(
		request: Request,
		read: (token: string) => Promise<V | null>,
		expiresAt: (viewer: V) => string | null,
	): Promise<{ viewer: V; headers: HeadersInit }>;
}

/** The options once resolved, as the flow's functions take them. */
export interface FlowContext<L extends string, C = undefined> {
	readonly options:
		| SignInFlowOptions<L, C>
		| SignInFlowWithoutSecondFactorOptions<L, C>;
	readonly paths: SignInPaths;
	readonly invalidCode: string;
	readonly challengeOver: readonly string[];
}

/**
 * What `codeRefusal` reads of the flow: the wording, and the codes it tells
 * apart. A `FlowContext` is one; so is what `stepUpSteps` builds.
 */
export interface CodeWording<L extends string> {
	readonly options: Pick<
		SignInFlowOptions<L>,
		'errors' | 'attemptsLeft' | 'throttled'
	>;
	readonly invalidCode: string;
	readonly challengeOver: readonly string[];
}
