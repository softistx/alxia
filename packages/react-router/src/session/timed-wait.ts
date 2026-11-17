import type { ApiErrorLike } from '../errors/api-error';

/** The API's `extensions.reason` of the first error (also in its `params`): `'throttled'` is a timed wait. */
export function reasonOf(error: ApiErrorLike): unknown {
	const extensions = error.errors[0]?.extensions;
	return extensions?.['reason'] ?? extensions?.params?.['reason'];
}

/** Whether the refusal carries `reason: 'throttled'`: a rate limit that asks to wait, whatever its code. */
export const isThrottledReason = (error: ApiErrorLike): boolean =>
	reasonOf(error) === 'throttled';

/** A 429, or a refusal whose `reason` is `'throttled'`: a rate limit asks to wait, whatever its code. */
export const isTimedWait = (error: ApiErrorLike): boolean =>
	error.status === 429 || isThrottledReason(error);
