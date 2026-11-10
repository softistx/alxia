/** Why an upload failed, from the status the app's media route answered. */
export type MediaUploadReason =
	| 'unauthenticated' // 401
	| 'forbidden' // 403
	| 'length_required' // 411
	| 'too_large' // 413
	| 'type_refused' // 415
	| 'rate_limited' // 429
	| 'unavailable' // 502, 503
	| 'timeout' // 504, or `timeoutMs` passed
	| 'failed' // any other refusal
	| 'network' // the request never got an answer
	| 'invalid_response' // a 2xx whose body is not `{ key, contentType, size }`
	| 'aborted'; // the signal fired

const BY_STATUS: Record<number, MediaUploadReason> = {
	401: 'unauthenticated',
	403: 'forbidden',
	411: 'length_required',
	413: 'too_large',
	415: 'type_refused',
	429: 'rate_limited',
	502: 'unavailable',
	503: 'unavailable',
	504: 'timeout',
};

/** The reason a refusal status stands for. */
export const reasonOf = (status: number): MediaUploadReason =>
	BY_STATUS[status] ?? 'failed';

/**
 * What `uploadMedia` rejects with. `status` is the HTTP status, `0` when there
 * was none (`network`, `aborted`); `code` is the `error` of the JSON refusal
 * when the answer had one, and `body` the whole JSON refusal (`{ error,
 * reason, ... }`, any shape the route's `onRefusal` gave it), `undefined` when
 * the answer was no JSON object. `retryAfter` is the wait in seconds the answer's
 * `Retry-After` header states (a 429 or 503 usually sends it), `undefined`
 * when the header is absent or invalid.
 */
export class MediaUploadError extends Error {
	override readonly name = 'MediaUploadError';
	constructor(
		readonly reason: MediaUploadReason,
		readonly status: number,
		readonly code?: string,
		readonly retryAfter?: number,
		readonly body?: Record<string, unknown>,
	) {
		super(`media upload failed: ${reason}${status ? ` (${status})` : ''}`);
	}
}

/**
 * The seconds a `Retry-After` header value asks to wait: whole seconds, or an
 * HTTP date (the seconds left until it, `0` once past). `undefined` when the
 * value is absent or neither.
 */
export function parseRetryAfter(
	value: string | null | undefined,
	now: number = Date.now(),
): number | undefined {
	const text = value?.trim();
	if (!text) return undefined;
	if (/^\d+$/.test(text)) return Number(text);
	if (!/[a-z]/i.test(text)) return undefined; // `-5` or `1.5` is no date
	const at = Date.parse(text);
	if (Number.isNaN(at)) return undefined;
	return Math.max(0, Math.ceil((at - now) / 1000));
}
