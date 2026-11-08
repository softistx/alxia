/**
 * The typed refusals of the media routes: one code per way a request is
 * turned away, each with its status. A read refused by `authorizeRead` is
 * `not_found`, as an object that is not there is: the two are not told apart.
 */

import {
	type AnyReply,
	type BaseContext,
	errorFormat,
	problem,
	problemOf,
} from '@alxia/core';

/** Why a media request was refused. */
export type MediaRefusalCode =
	| 'not_found'
	| 'forbidden'
	| 'unsupported_type'
	| 'too_large'
	| 'empty_body'
	| 'size_mismatch'
	| 'interrupted'
	| 'stalled'
	| 'range_not_satisfiable'
	| 'throttled'
	| 'unprocessable'
	| 'unavailable';

/** The status each code answers with. */
export const MEDIA_REFUSAL_STATUS = {
	not_found: 404,
	forbidden: 403,
	unsupported_type: 415,
	too_large: 413,
	empty_body: 400,
	size_mismatch: 400,
	interrupted: 400,
	stalled: 408,
	range_not_satisfiable: 416,
	throttled: 429,
	unprocessable: 422,
	unavailable: 503,
} as const satisfies Record<MediaRefusalCode, number>;

export type MediaRefusalStatus =
	(typeof MEDIA_REFUSAL_STATUS)[MediaRefusalCode];

/** What a refusal may carry beside its code. */
export interface MediaRefusalDetails {
	/** `too_large`: the most bytes the kind takes. */
	readonly limit?: number;
	/** `throttled`: seconds to wait. */
	readonly retryAfter?: number;
	/** `range_not_satisfiable`: the whole object's size, when known. */
	readonly size?: number;
	/** `unsupported_type`: the types the kind accepts. */
	readonly accept?: readonly string[];
	/** `unprocessable`: what about the file its renditions could not be made from (`decode`, `dimensions`, `pixels`). */
	readonly reason?: string;
}

/** A request turned away. Thrown inside the routes, answered by them. */
export class MediaRefusal extends Error {
	override readonly name = 'MediaRefusal';
	readonly code: MediaRefusalCode;
	readonly status: MediaRefusalStatus;
	readonly details: MediaRefusalDetails;

	constructor(
		code: MediaRefusalCode,
		details: MediaRefusalDetails = {},
		options?: { cause?: unknown },
	) {
		super(`media: ${code}`, options);
		this.code = code;
		this.status = MEDIA_REFUSAL_STATUS[code];
		this.details = details;
	}
}

/** Whether `error` is a `MediaRefusal`, whichever copy of the package threw it. */
export function isMediaRefusal(error: unknown): error is MediaRefusal {
	return (
		error instanceof MediaRefusal ||
		(error instanceof Error && error.name === 'MediaRefusal' && 'code' in error)
	);
}

/** The reply a refusal is answered with, unless the `refusal` option answers it. */
export function refusalReply(
	ctx: BaseContext,
	refusal: MediaRefusal,
): AnyReply {
	const { code, status, details } = refusal;
	const headers: Record<string, string> = {};
	if (details.retryAfter !== undefined) {
		headers['retry-after'] = String(Math.max(1, Math.ceil(details.retryAfter)));
	}
	if (code === 'range_not_satisfiable' && details.size !== undefined) {
		headers['content-range'] = `bytes */${details.size}`;
	}
	// Whatever the app's other headers say, a refusal is not kept.
	headers['cache-control'] = 'no-store';
	const extensions = {
		...(details.limit !== undefined && { limit: details.limit }),
		...(details.retryAfter !== undefined && {
			retryAfter: Math.max(1, Math.ceil(details.retryAfter)),
		}),
		...(details.accept !== undefined && { accept: details.accept }),
		...(details.reason !== undefined && { reason: details.reason }),
	};
	if (errorFormat(ctx) === 'problem') {
		return problem(
			problemOf(ctx, {
				status,
				type: `urn:alxia:media:${code.replaceAll('_', '-')}`,
				...extensions,
			}),
			{ headers },
		);
	}
	return ctx.reply(status, { error: code, ...extensions }, { headers });
}
