import { data } from 'react-router';
import {
	type ApiErrorLike,
	attemptsLeftOf,
	isApiErrorLike,
	retryAfterOf,
} from '../errors/api-error';
import { INVALID_CODE, MAIL_THROTTLED, UNAUTHENTICATED } from './codes';
import type { CodeWording } from './flow-types';
import { samesitePost } from './guard';
import type {
	StepUpConfirmAnswer,
	StepUpError,
	StepUpRequestAnswer,
} from './model';
import { codeRefusal } from './step';
import { STEP_UP_OVER, STEP_UP_REQUIRED } from './step-up-codes';
import { signingOut } from './step-up-signed-out';
import type {
	StepUpRun,
	StepUpStayed,
	StepUpSteps,
	StepUpStepsOptions,
} from './step-up-types';

type Refused = Extract<StepUpConfirmAnswer, { ok: false }>;

interface StepUpContext<L extends string, C> extends CodeWording<L> {
	readonly steps: StepUpStepsOptions<L, C>;
	/** The sign-in's redirect, bound; `resolve` makes sure `onSignedOut` has one. */
	readonly signInRedirect: ((request: Request) => Response) | undefined;
	readonly stepUpRequired: string;
	readonly mailThrottled: string;
	readonly unauthenticated: string;
}

function resolve<L extends string, C>(
	steps: StepUpStepsOptions<L, C>,
): StepUpContext<L, C> {
	const invalidCode = steps.codes?.invalidCode ?? INVALID_CODE;
	const challengeOver = steps.codes?.challengeOver ?? STEP_UP_OVER;
	if (challengeOver.includes(invalidCode)) {
		throw new TypeError(
			`stepUpSteps(): the code ${JSON.stringify(invalidCode)} is both the wrong-code code (codes.invalidCode) and in codes.challengeOver. A wrong code that leaves tries cannot end the challenge.`,
		);
	}
	if (steps.onSignedOut === 'sign-in' && !steps.signIn.signInRedirect) {
		throw new TypeError(
			"stepUpSteps(): onSignedOut: 'sign-in' needs signIn.signInRedirect, which the sign-in given has not.",
		);
	}
	const { signIn } = steps;
	return {
		options: signIn,
		signInRedirect: signIn.signInRedirect?.bind(signIn),
		steps,
		invalidCode,
		challengeOver,
		stepUpRequired: steps.codes?.stepUpRequired ?? STEP_UP_REQUIRED,
		mailThrottled: steps.codes?.mailThrottled ?? MAIL_THROTTLED,
		unauthenticated: steps.codes?.unauthenticated ?? UNAUTHENTICATED,
	};
}

/** The refusal's message: the app's own wording, else `errors`'. */
function worded<L extends string, C>(
	{ steps }: StepUpContext<L, C>,
	error: ApiErrorLike,
	language: L,
): string {
	return (
		steps.wording?.(error, language) ??
		steps.signIn.errors.apiErrorMessage(error, language)
	);
}

/** A code the API refused. With none left the challenge is spent, whatever the factor: ask for a new one. A timed wait is `reason: 'throttled'`, read before this. */
function refusedCode<L extends string, C>(
	context: StepUpContext<L, C>,
	error: ApiErrorLike,
	language: L,
): Omit<Refused, 'ok' | 'intent'> {
	const { steps } = context;
	const attemptsLeft = attemptsLeftOf(error);
	if (attemptsLeft === 0) {
		return {
			error: 'expired',
			attemptsLeft,
			locked: false,
			message: steps.spent(language),
		};
	}
	const message =
		codeRefusal(context, error, language, undefined) ??
		steps.signIn.errors.apiErrorMessage(error, language);
	return {
		error: 'invalid',
		...(attemptsLeft === undefined ? {} : { attemptsLeft }),
		locked: false,
		message,
	};
}

/** The API's `extensions.reason` of the first error (also in its `params`): `'throttled'` is a timed wait. */
function reasonOf(error: ApiErrorLike): unknown {
	const extensions = error.errors[0]?.extensions;
	return extensions?.['reason'] ?? extensions?.params?.['reason'];
}

/** A 429, or a refusal whose `reason` is `'throttled'`: a rate limit asks to wait, whatever its code. */
function isTimedWait(error: ApiErrorLike): boolean {
	return error.status === 429 || reasonOf(error) === 'throttled';
}

/** The mail throttle's code, or a timed wait. */
function isThrottle<L extends string, C>(
	context: StepUpContext<L, C>,
	error: ApiErrorLike,
): boolean {
	return error.code === context.mailThrottled || isTimedWait(error);
}

async function requestStep<L extends string, C>(
	context: StepUpContext<L, C>,
	run: Parameters<StepUpSteps<L>['request']>[0],
	{ request, language }: Parameters<StepUpSteps<L>['request']>[1],
): Promise<StepUpRequestAnswer | StepUpStayed<StepUpRequestAnswer>> {
	samesitePost(context.steps.signIn.json, request);
	const intent = 'request-step-up';
	try {
		const { challenge, via } = await run();
		return { ok: true, intent, challenge, via };
	} catch (error) {
		const refusal = context.steps.signIn.errors.apiRefusal(error, language);
		if (!refusal) throw error;
		const api = isApiErrorLike(error);
		const message = api ? worded(context, error, language) : refusal.message;
		const throttled = api && isThrottle(context, error);
		const retryAfter = throttled ? retryAfterOf(error) : undefined;
		return data<StepUpRequestAnswer>(
			{
				ok: false,
				intent,
				error: throttled ? 'throttled' : 'failed',
				message,
				...(retryAfter === undefined ? {} : { retryAfter }),
			},
			{ status: refusal.status },
		);
	}
}

async function confirmStep<L extends string, C>(
	context: StepUpContext<L, C>,
	run: () => Promise<unknown>,
	{ request, language }: Parameters<StepUpSteps<L>['confirm']>[1],
): Promise<StepUpConfirmAnswer | StepUpStayed<StepUpConfirmAnswer>> {
	samesitePost(context.steps.signIn.json, request);
	const intent = 'confirm-step-up';
	try {
		await run();
		return { ok: true, intent };
	} catch (error) {
		const refusal = context.steps.signIn.errors.apiRefusal(error, language);
		if (!refusal) throw error;
		const stay = (
			failure: Omit<Refused, 'ok' | 'intent'>,
		): StepUpStayed<StepUpConfirmAnswer> =>
			data<StepUpConfirmAnswer>(
				{ ok: false, intent, ...failure },
				{ status: refusal.status },
			);
		const failed = (message: string) =>
			stay({ error: 'failed' satisfies StepUpError, locked: false, message });
		if (!isApiErrorLike(error)) return failed(refusal.message);
		if (isTimedWait(error)) {
			const retryAfter = retryAfterOf(error);
			return stay({
				error: 'throttled',
				locked: false,
				message: worded(context, error, language),
				...(retryAfter === undefined ? {} : { retryAfter }),
			});
		}
		if (error.code === context.invalidCode) {
			return stay(refusedCode(context, error, language));
		}
		if (error.code && context.challengeOver.includes(error.code)) {
			return stay({
				error: 'expired',
				locked: false,
				message:
					context.steps.wording?.(error, language) ??
					context.steps.spent(language),
			});
		}
		return failed(worded(context, error, language));
	}
}

async function routeStep<L extends string, C>(
	context: StepUpContext<L, C>,
	run: StepUpRun,
	call: Parameters<StepUpSteps<L>['request']>[1],
) {
	const { json } = context.steps.signIn;
	samesitePost(json, call.request);
	if (context.steps.onSignedOut !== 'sign-in')
		return routeIntent(context, run, call);
	const redirect = context.signInRedirect;
	if (!redirect) return routeIntent(context, run, call);
	return signingOut(
		{
			signIn: { signInRedirect: redirect },
			unauthenticated: context.unauthenticated,
			run,
			request: call.request,
		},
		(watched) => routeIntent(context, watched, call),
	);
}

async function routeIntent<L extends string, C>(
	context: StepUpContext<L, C>,
	run: StepUpRun,
	call: Parameters<StepUpSteps<L>['request']>[1],
) {
	const { json } = context.steps.signIn;
	const body = (await json.readJson(call.request)) as {
		intent?: unknown;
		challenge?: unknown;
		code?: unknown;
		via?: unknown;
	} | null;
	if (body?.intent === 'request-step-up') {
		return requestStep(context, () => run.request(), call);
	}
	if (
		body?.intent === 'confirm-step-up' &&
		typeof body.challenge === 'string' &&
		typeof body.code === 'string'
	) {
		const { challenge, code } = body;
		const via =
			body.via === 'email' || body.via === 'secondFactor'
				? body.via
				: undefined;
		return confirmStep(context, () => run.confirm({ challenge, code }), {
			...call,
			via,
		});
	}
	throw data('Not a step-up intent', { status: 400 });
}

/**
 * The server side of a BFF's step-up: `request` and `confirm` answer the
 * page's fetcher with `StepUpRequestAnswer` and `StepUpConfirmAnswer`, which
 * `stepUpReducer` takes as they are. It speaks `@softistx/janus`'s words
 * (`CODE_INVALID`, `TOKEN_*`, `STEP_UP_REQUIRED`); the app maps the rest.
 *
 * @example
 * const stepUp = stepUpSteps({
 * 	errors,
 * 	attemptsLeft: (count, language) => t('code.attempts-left', { count }, language),
 * 	spent: (language) => t('step-up.spent', {}, language),
 * 	locked: (language) => t('step-up.locked', {}, language),
 * });
 */
export function stepUpSteps<L extends string, C = undefined>(
	options: StepUpStepsOptions<L, C>,
): StepUpSteps<L> {
	const context = resolve(options);
	return {
		request: (run, o) => requestStep(context, run, o),
		confirm: (run, o) => confirmStep(context, run, o),
		route: (run, o) => routeStep(context, run, o),
		isStepUpRequired: (error) =>
			isApiErrorLike(error) && error.code === context.stepUpRequired,
	};
}
