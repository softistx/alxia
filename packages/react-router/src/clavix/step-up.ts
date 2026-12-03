import type { OidcSignInOptions } from '../oidc';
import { safeNext } from '../session/model/safe-next';
import type { ClavixStepUp } from './types';

/** The query parameters the start route reads for a step-up. */
export const CLAVIX_STEP_UP_PARAMS = {
	/** `1` asks for the app's `stepUp.acrValues`. */
	stepUp: 'step-up',
	/** `login` asks the issuer to authenticate again. */
	prompt: 'prompt',
	next: 'next',
} as const;

/** Options of {@link clavixStepUpUrl}. */
export interface ClavixStepUpUrlOptions {
	/** The start route's path; `/auth/clavix` by default. */
	readonly start?: string | undefined;
	/** Adds `prompt=login`, so the issuer asks again even with a live session. */
	readonly prompt?: boolean | undefined;
}

/**
 * The start URL of a step-up: the start route with `step-up=1` and a safe `next` (a path
 * of this site only, `/` otherwise), e.g. to link a refusal such as
 * `auth.errors.second-factor-required` to it. The app's `clavixRoutes({ stepUp })` must allow it.
 *
 * @example
 * clavixStepUpUrl('/billing?tab=cards'); // '/auth/clavix?step-up=1&next=%2Fbilling%3Ftab%3Dcards'
 */
export function clavixStepUpUrl(
	next?: string | null,
	options: ClavixStepUpUrlOptions = {},
): string {
	const query = new URLSearchParams({ [CLAVIX_STEP_UP_PARAMS.stepUp]: '1' });
	if (options.prompt) query.set(CLAVIX_STEP_UP_PARAMS.prompt, 'login');
	query.set(CLAVIX_STEP_UP_PARAMS.next, safeNext(next));
	return `${options.start ?? '/auth/clavix'}?${query}`;
}

/**
 * What the start route adds to the sign-in: the allow-listed `acr_values` when the request
 * asks for a step-up and the app set `stepUp`; `prompt=login` when the app forces it, or the
 * request asks for it on a step-up. Never anything from the URL but these two flags.
 */
export function stepUpOf(
	stepUp: ClavixStepUp | undefined,
	request: Request,
): OidcSignInOptions | undefined {
	if (!stepUp || stepUp.acrValues.length === 0) return undefined;
	const query = new URL(request.url).searchParams;
	if (query.get(CLAVIX_STEP_UP_PARAMS.stepUp) !== '1') return undefined;
	const login =
		stepUp.prompt === 'login' ||
		query.get(CLAVIX_STEP_UP_PARAMS.prompt) === 'login';
	return {
		acrValues: stepUp.acrValues,
		...(login && { prompt: 'login' }),
	};
}
