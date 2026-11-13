/** The types a kind's callbacks take and answer. */

export type MaybePromise<T> = T | Promise<T>;

/** What an upload declares before its body is read: the `quota` hook is given it. */
export interface MediaUploadIntent {
	/** The `Content-Length` the request declared, in bytes; `undefined` when it declared none. */
	readonly declared: number | undefined;
	/** The request's content type, without parameters (`image/png`). */
	readonly type: string;
}

/**
 * What a kind's `throttle` answers: `true` (or nothing) lets the upload
 * through; `false` refuses it 429; a number refuses it 429 with that many
 * seconds in `Retry-After`.
 */
export type ThrottleDecision = boolean | number | undefined | void;
