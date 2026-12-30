import type { data } from 'react-router';
import type { ApiErrorLike } from '../errors/api-error';
import type { SignInFlow } from './flow-types';
import type {
	StepUpConfirmAnswer,
	StepUpRequestAnswer,
	StepUpVia,
} from './model';
import type { SignInCodes } from './step-types';

/** The codes the step-up tells apart; `@softistx/janus`'s by default. */
export interface StepUpCodes extends SignInCodes {
	/** The code of a mutation that needs a step-up first (`'STEP_UP_REQUIRED'`). */
	readonly stepUpRequired?: string | undefined;
	/** The code of a mail the API holds back (`'MAIL_THROTTLED'`): `request` answers `error: 'throttled'`. Any 429 is throttled too, whatever its code. */
	readonly mailThrottled?: string | undefined;
	/** The code of an API answer for no session or a dead one (`'UNAUTHENTICATED'`): what `onSignedOut` redirects on. */
	readonly unauthenticated?: string | undefined;
}

/**
 * What the step-up reads of the app's sign-in: `errors`, `json` (a step runs
 * only for a same-site JSON post) and `attemptsLeft`, and `signInRedirect`
 * when `onSignedOut` is `'sign-in'`. A `signInFlow(...)` fits, and so does a
 * hand-written sign-in that offers those members.
 */
export type StepUpSignIn<L extends string, C = undefined> = Pick<
	SignInFlow<L, C>,
	'errors' | 'json' | 'attemptsLeft'
> &
	Partial<Pick<SignInFlow<L, C>, 'signInRedirect'>>;

export interface StepUpStepsOptions<L extends string, C = undefined> {
	/**
	 * The app's sign-in: a `signInFlow(...)`, or any object with the members
	 * the step-up reads (`StepUpSignIn`). With `onSignedOut: 'sign-in'` it
	 * must have `signInRedirect` too, or `stepUpSteps` throws a `TypeError`.
	 * A flow typed with a caller context (`C`) is as good: the step-up never
	 * revokes, so it never reads one.
	 */
	readonly signIn: StepUpSignIn<L, C>;
	/**
	 * A challenge that is over, worded ("ask for a new code"): the text when
	 * the tries ran out, and the fallback for a challenge that is gone when
	 * `wording` has nothing to say about its code.
	 */
	spent(language: L): string;
	/**
	 * @deprecated No longer read. A code with no try left is a spent challenge
	 * (`expired`), and a timed wait is `throttled` with `retryAfter`; `locked`
	 * is always `false`.
	 */
	readonly locked?: ((language: L) => string) | undefined;
	/**
	 * The app's own words for a refusal that is not a code's (a mail
	 * throttle's wait, say), before `errors`' default. `undefined` keeps the
	 * default. It is also asked for a refusal whose code is in
	 * `codes.challengeOver` (an unknown or expired challenge), where `undefined`
	 * falls back to `spent`; the tries running out is always `spent`.
	 */
	readonly wording?:
		| ((error: ApiErrorLike, language: L) => string | undefined)
		| undefined;
	readonly codes?: StepUpCodes | undefined;
	/**
	 * What `route` does when the user is signed out. `'sign-in'` redirects to
	 * the flow's sign-in page (clearing the session cookie) when `run` fails
	 * with `codes.unauthenticated` (`UNAUTHENTICATED`) as an `ApiError`, or, from `request` only, a bare 401 response (from `confirm` a bare 401 stays a refusal, since a wrong code is a 401 too: `run.confirm` must throw an `ApiError` for the API's code refusals);
	 * `next` is the page the request came from (a same-site `Referer`, else the
	 * route's own path). A wrong or expired code (also a 401 from the API)
	 * stays a refusal for the dialog, and a second-factor-required answer is a
	 * refusal too, never a redirect of the fetcher. Unset keeps `route` as it
	 * was: `run`'s failures are the app's to read.
	 */
	readonly onSignedOut?: 'sign-in' | undefined;
}

/** An answer that stays on the page: the answer, with the API's status. */
export type StepUpStayed<T> = ReturnType<typeof data<T>>;

/**
 * What each step takes beside `run`: the request, whose headers must be a
 * same-site JSON post's (a native form post goes back to its page, another
 * site is a 403), and the language of the wording.
 */
export interface StepUpCall<L extends string> {
	readonly request: Request;
	readonly language: L;
}

/**
 * What `StepUpSteps.route` calls for each intent: the app's own API calls,
 * with the fields the page posted.
 */
export interface StepUpRun {
	/** Asks the API for a challenge (`requestStepUp`). */
	request(): Promise<{ readonly challenge: string; readonly via: StepUpVia }>;
	/** Confirms the code of the challenge (`confirmStepUp`). */
	confirm(input: {
		readonly challenge: string;
		readonly code: string;
	}): Promise<unknown>;
}

export interface StepUpSteps<L extends string> {
	/**
	 * Starts a step-up (`requestStepUp`): the challenge and how it is
	 * confirmed. The challenge goes to the page's fetcher and nowhere else.
	 * A refusal is `error: 'failed'` with the
	 * message and the API's status, and a throttled mail or any 429 (a rate
	 * limit) `error: 'throttled'`, with `retryAfter` when the API says how long; an API it cannot reach is a 503. Anything
	 * that is not an API failure is thrown. Only a same-site JSON post goes on.
	 */
	request(
		run: () => Promise<{ readonly challenge: string; readonly via: StepUpVia }>,
		options: StepUpCall<L>,
	): Promise<StepUpRequestAnswer | StepUpStayed<StepUpRequestAnswer>>;
	/**
	 * Confirms the step-up with the code (`confirmStepUp`). A refusal says
	 * why: `invalid` with the tries left, `expired` (ask again), `throttled`
	 * (a 429, or `extensions.reason === 'throttled'`: wait `retryAfter`, the
	 * challenge and its tries stay), or `failed`; with no try left and no
	 * `reason` the challenge is spent: `expired`, whatever `via`.
	 */
	confirm(
		run: () => Promise<unknown>,
		options: StepUpCall<L> & {
			/** @deprecated No longer read: the answer does not depend on the factor. */
			readonly via?: StepUpVia | undefined;
		},
	): Promise<StepUpConfirmAnswer | StepUpStayed<StepUpConfirmAnswer>>;
	/**
	 * The whole action of a resource route that serves the step-up to any
	 * page: reads the same-site JSON body, runs `request` for
	 * `{ intent: 'request-step-up' }` and `confirm` for
	 * `{ intent: 'confirm-step-up', challenge, code }` (a `via` in the body is ignored), and answers what
	 * those steps answer. Any other intent, or a confirm with no challenge or
	 * code, is a 400. With `onSignedOut: 'sign-in'` a signed-out user is
	 * redirected to sign-in (thrown) instead of answered.
	 */
	route(
		run: StepUpRun,
		options: StepUpCall<L>,
	): Promise<
		| StepUpRequestAnswer
		| StepUpConfirmAnswer
		| StepUpStayed<StepUpRequestAnswer>
		| StepUpStayed<StepUpConfirmAnswer>
	>;
	/** Whether `error` is the API asking for a step-up first. */
	isStepUpRequired(error: unknown): boolean;
}
