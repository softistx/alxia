/**
 * The typed refusals of the media routes: one code per way a request is
 * turned away, each with its status. A read refused by `authorizeRead` is
 * `not_found`, as an object that is not there is: the two are not told apart.
 * A guard that sees no viewer answers `{ code: 'unauthenticated' }` (a 401)
 * instead of `false`.
 */

import {
	type AnyReply,
	type BaseContext,
	type ClientErrorStatus,
	errorFormat,
	problem,
	problemOf,
	type ServerErrorStatus,
} from '@softistx/alxia';

/** Why a media request was refused. */
export type MediaRefusalCode =
	| 'unauthenticated'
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
	| 'infected'
	| 'unscannable'
	| 'invalid_crop'
	| 'unavailable';

/** The status each code answers with. */
export const MEDIA_REFUSAL_STATUS = {
	unauthenticated: 401,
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
	infected: 422,
	unscannable: 422,
	invalid_crop: 400,
	unavailable: 503,
} as const satisfies Record<MediaRefusalCode, number>;

export type MediaRefusalStatus =
	(typeof MEDIA_REFUSAL_STATUS)[MediaRefusalCode];

/** What a refusal may carry beside its code. */
export interface MediaRefusalDetails {
	/** `too_large`: the most bytes the kind takes. */
	readonly limit?: number;
	/** `throttled`, and `unavailable` from a scanner: seconds to wait. */
	readonly retryAfter?: number;
	/** `range_not_satisfiable`: the whole object's size, when known. */
	readonly size?: number;
	/** `unsupported_type`: the types the kind accepts. */
	readonly accept?: readonly string[];
	/**
	 * `unprocessable`: what about the file its renditions could not be made from
	 * (`decode`, `dimensions`, `pixels`). `unscannable`: why the scanner could
	 * not look through it (`encrypted`, `limits`, `too-large`).
	 */
	readonly reason?: string;
	/** `unprocessable` with the reason `dimensions`: the smallest side, in pixels, a picture may have. */
	readonly min?: number;
	/**
	 * Parameters the app words the refusal from, answered beside the code
	 * (`{ error: 'in_use', count: 3 }`). A name the answer already uses
	 * (`error`, `type`, `status`, `title`, `detail`, `instance`) is dropped.
	 */
	readonly params?: Readonly<Record<string, unknown>>;
	/** A refusal of the app's own code (see `MediaDenial`): its status. */
	readonly status?: number;
}

/**
 * What a kind's `authorize*` callbacks may answer instead of `false`: a
 * refusal of the app's own, with its code and its status (`{ code: 'in_use',
 * status: 409 }`), answered as any other refusal is.
 */
export interface MediaDenial {
	/** Snake case: lower-case words and digits joined by underscores. */
	readonly code: string;
	/**
	 * An HTTP error status, 400 to 599. Left out, it is the status of a code
	 * the package has (`{ code: 'unauthenticated' }` is a 401); a code of
	 * your own needs it.
	 */
	readonly status?: number;
	readonly params?: Readonly<Record<string, unknown>>;
}

/** What an `authorize*` callback answers: allowed or not, or a refusal of its own. */
export type MediaVerdict = boolean | MediaDenial;

const DENIAL_CODE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;

/** Whether `value` is the denial shape (and not a boolean). */
function isDenial(value: unknown): value is MediaDenial {
	return typeof value === 'object' && value !== null && 'code' in value;
}

/** Whether a denial has a status 400 to 599, or none and a code with a status of its own. */
function validStatus(denial: MediaDenial): boolean {
	if (denial.status === undefined)
		return Object.hasOwn(MEDIA_REFUSAL_STATUS, denial.code);
	return (
		Number.isInteger(denial.status) &&
		denial.status >= 400 &&
		denial.status <= 599
	);
}

/**
 * The refusal an `authorize*` answer comes to: none for `true`, `otherwise`
 * for `false`, the denial's own for a `MediaDenial`. A denial with a bad code
 * or status is the app's bug (a 500), not a refusal.
 */
export function refusalOfVerdict(
	verdict: unknown,
	otherwise: MediaRefusal,
): MediaRefusal | undefined {
	if (verdict === true) return undefined;
	if (verdict === false) return otherwise;
	if (
		!isDenial(verdict) ||
		typeof verdict.code !== 'string' ||
		!DENIAL_CODE.test(verdict.code) ||
		!validStatus(verdict)
	) {
		throw new TypeError(
			'@softistx/alxia-media: an authorize callback answers true, false or { code, status } (snake_case code, status 400 to 599)',
		);
	}
	return new MediaRefusal(verdict.code, {
		...(verdict.status !== undefined && { status: verdict.status }),
		...(verdict.params !== undefined && { params: verdict.params }),
	});
}

/** A request turned away. Thrown inside the routes, answered by them. */
export class MediaRefusal extends Error {
	override readonly name = 'MediaRefusal';
	readonly code: MediaRefusalCode | (string & {});
	readonly status: number;
	readonly details: MediaRefusalDetails;

	constructor(
		code: MediaRefusalCode | (string & {}),
		details: MediaRefusalDetails = {},
		options?: { cause?: unknown },
	) {
		super(`media: ${code}`, options);
		this.code = code;
		const given = details.status;
		// A refusal never answers below 400 or above 599: a `status` out of
		// range is ignored, and a code of the app's own without one is a 500.
		const valid =
			given !== undefined &&
			Number.isInteger(given) &&
			given >= 400 &&
			given <= 599;
		this.status = valid
			? given
			: ((Object.hasOwn(MEDIA_REFUSAL_STATUS, code)
					? (MEDIA_REFUSAL_STATUS as Record<string, number>)[code]
					: undefined) ?? 500);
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

const RESERVED = new Set([
	'error',
	'type',
	'status',
	'title',
	'detail',
	'instance',
]);

const reservedFree = (params: MediaRefusalDetails['params']) =>
	Object.fromEntries(
		Object.entries(params ?? {}).filter(([name]) => !RESERVED.has(name)),
	);

/** The reply a refusal is answered with, unless the `refusal` option answers it. */
export function refusalReply(
	ctx: BaseContext,
	refusal: MediaRefusal,
): AnyReply {
	const { code, details } = refusal;
	// A denial's status is checked 400 to 599 where it is read.
	const status = refusal.status as ClientErrorStatus | ServerErrorStatus;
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
		...reservedFree(details.params),
		...(details.limit !== undefined && { limit: details.limit }),
		...(details.retryAfter !== undefined && {
			retryAfter: Math.max(1, Math.ceil(details.retryAfter)),
		}),
		...(details.accept !== undefined && { accept: details.accept }),
		...(details.reason !== undefined && { reason: details.reason }),
		...(details.min !== undefined && { min: details.min }),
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
