import { isNamed } from './api-error';

/** A reply of a REST/OpenAPI client, as far as `problemError` reads it: `{ status, data }`. */
export interface ProblemReply {
	readonly status: number;
	/** The parsed body; a problem document (RFC 9457) when the API refused. */
	readonly data?: unknown;
}

export interface ProblemErrorOptions {
	/** The `x-request-id` the API answered (`requestIdOf(response)`). */
	requestId?: string | undefined;
}

/** A refusal read from a REST API's RFC 9457 problem reply. */
export interface ProblemErrorLike extends Error {
	/** The HTTP status of the reply. */
	readonly status: number;
	/** The problem's `title`, else `Error <status>`. */
	readonly title: string;
	/** The problem's `detail`, when it has one. */
	readonly detail?: string | undefined;
	/** The problem's `type` URI, when it has one. */
	readonly type?: string | undefined;
	/** The problem's `instance` URI, when it has one. */
	readonly instance?: string | undefined;
	/** The id the API logged the request under, when the caller kept it. */
	requestId?: string | undefined;
}

const text = (value: unknown): string | undefined =>
	typeof value === 'string' && value ? value : undefined;

/**
 * The error of an RFC 9457 problem reply. Its `message` is the problem's
 * `detail`, else its `title`, else `Error <status>`.
 */
export class ProblemError extends Error implements ProblemErrorLike {
	override readonly name = 'ProblemError';
	readonly status: number;
	readonly title: string;
	readonly detail: string | undefined;
	readonly type: string | undefined;
	readonly instance: string | undefined;
	requestId: string | undefined;

	constructor(reply: ProblemReply, { requestId }: ProblemErrorOptions = {}) {
		const body =
			typeof reply.data === 'object' && reply.data !== null
				? (reply.data as {
						title?: unknown;
						detail?: unknown;
						type?: unknown;
						instance?: unknown;
					})
				: {};
		const title = text(body.title) ?? `Error ${reply.status}`;
		const detail = text(body.detail);
		super(detail ?? title);
		this.status = reply.status;
		this.title = title;
		this.detail = detail;
		this.type = text(body.type);
		this.instance = text(body.instance);
		this.requestId = requestId;
	}
}

/**
 * Turns a REST/OpenAPI client's `{ status, data }` reply into a
 * `ProblemError`; a body that is not a problem document gives `Error <status>`.
 */
export function problemError(
	reply: ProblemReply,
	options?: ProblemErrorOptions,
): ProblemError {
	return new ProblemError(reply, options);
}

/**
 * Whether `error` is a `ProblemError`, told by its name and a numeric
 * `status`, never `instanceof`, so it holds across two copies of the package.
 */
export function isProblemErrorLike(error: unknown): error is ProblemErrorLike {
	return (
		isNamed(error, 'ProblemError') &&
		typeof (error as { status?: unknown }).status === 'number'
	);
}
