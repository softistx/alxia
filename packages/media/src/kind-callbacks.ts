/** The types a kind's callbacks take and answer. */

import type { MediaVerdict } from './refusal';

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

/**
 * A kind's `quota`: given the context (`ctx.request` is the request) and
 * what the upload declares (`declared` is the `Content-Length`, `undefined`
 * when none), once the upload is permitted, throttled, of an accepted type
 * and within `maxBytes`, still before a byte of the body is read. `true`
 * lets it through, `false` is a 403, a `MediaDenial` is answered as it says
 * (`{ code: 'quota_exceeded', status: 402 }`).
 */
export type MediaQuota<Ctx> = (
	ctx: Ctx,
	upload: MediaUploadIntent,
) => MaybePromise<MediaVerdict>;

/** A kind's `throttle`: given the context, before its body is read. */
export type MediaThrottle<Ctx> = (ctx: Ctx) => MaybePromise<ThrottleDecision>;
