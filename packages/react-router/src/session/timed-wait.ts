import { type ApiErrorLike, isThrottledReason } from '../errors/api-error';

/** A 429, or a refusal whose `reason` is `'throttled'`: a rate limit asks to wait, whatever its code. */
export const isTimedWait = (error: ApiErrorLike): boolean =>
	error.status === 429 || isThrottledReason(error);
