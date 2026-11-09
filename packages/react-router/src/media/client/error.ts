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
 * when the answer had one.
 */
export class MediaUploadError extends Error {
	override readonly name = 'MediaUploadError';
	constructor(
		readonly reason: MediaUploadReason,
		readonly status: number,
		readonly code?: string,
	) {
		super(`media upload failed: ${reason}${status ? ` (${status})` : ''}`);
	}
}
