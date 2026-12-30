import type { data } from 'react-router';
import type { ApiErrorLike } from '../errors/api-error';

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

/** The codes the flow tells apart; `@softistx/janus`'s by default. */
export interface SignInCodes {
	/** A wrong code that may leave tries (`'CODE_INVALID'`). */
	readonly invalidCode?: string | undefined;
	/** The codes that end the challenge (`TOKEN_UNKNOWN`, `TOKEN_SPENT`, `TOKEN_EXPIRED`). */
	readonly challengeOver?: readonly string[] | undefined;
}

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

/** A form step's answer when it stays on the page: the form's message, with a status. */
export type SignInStayed<T extends object> = ReturnType<
	typeof data<SignInFormError<T>>
>;

/**
 * What `refused` may put in `fields`: any key but the flow's own (`formError`,
 * `throttled`, `retryAfter`) and those of `extra` (`T`), so the answer's type
 * is what it holds.
 */
export type SignInOwnFields<T extends object> = object &
	Partial<Record<KeysOf<T> | keyof SignInFormError, never>>;

/** The keys of every member of a union, not only the ones they share. */
type KeysOf<T> = T extends unknown ? keyof T : never;

/**
 * A `refused` answer with data of its own: `message` is the form's message
 * (`formError`), `fields` reach the answer beside it (tries left, a wait).
 */
export interface SignInRefusal<F extends object> {
	readonly message: string;
	readonly fields: F;
}

/** What `signInStep` takes beside the step to run. */
export interface SignInStepOptions<
	L extends string,
	T extends object,
	F extends SignInOwnFields<T> = Record<never, never>,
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
