/** Why a call to the machine API failed. */
export type ClavixMachineReason =
	/**
	 * The token endpoint answered with an error (`code` is its OAuth error, such
	 * as `invalid_client`). `retryable` says whether it was only a limit.
	 */
	| 'token_refused'
	/** Clavix answered a call with a GraphQL error (`code` is its `extensions.code`). */
	| 'refused'
	/** Clavix could not be reached, or answered too late. Retry. */
	| 'unreachable'
	/** Clavix answered what the client does not understand. */
	| 'invalid_response';

/** The `extensions.code` values the machine API documents. */
export type ClavixMachineCode =
	| 'USER_EXISTS'
	| 'INVITE_TOO_SOON'
	| 'PENDING_INVITATIONS_LIMIT'
	| 'BAD_USER_INPUT'
	| 'IMPORT_INVALID'
	| 'FORBIDDEN'
	| 'NOT_FOUND'
	| 'RATE_LIMITED'
	| 'SERVICE_UNAVAILABLE';

/**
 * Whether the token endpoint asked to come back later: a timeout (408), a
 * limit (429) or one of the OAuth errors that say so.
 */
const isTransient = (status: number | undefined, code: string | undefined) =>
	status === 408 ||
	status === 429 ||
	code === 'temporarily_unavailable' ||
	code === 'slow_down';

/**
 * A refusal or an outage of the machine API. Its message and fields carry no
 * secret, token or address: a reason, a code and a status.
 */
export class ClavixMachineError extends Error {
	override readonly name = 'ClavixMachineError';

	constructor(
		readonly reason: ClavixMachineReason,
		/** The OAuth error or the GraphQL `extensions.code`; `undefined` when there is none. */
		readonly code?: ClavixMachineCode | (string & {}),
		/** The HTTP status of the answer, when there was one. */
		readonly status?: number,
		/** What `Retry-After` asked, in milliseconds, on a 429 or 503. */
		readonly retryAfterMs?: number,
	) {
		super(
			`Clavix machine API: ${reason}${code === undefined ? '' : ` (${code})`}`,
		);
	}

	/** Whether the same call may succeed later: an outage, a limit or a busy import. */
	get retryable(): boolean {
		return (
			this.reason === 'unreachable' ||
			this.code === 'RATE_LIMITED' ||
			this.code === 'INVITE_TOO_SOON' ||
			this.code === 'SERVICE_UNAVAILABLE' ||
			(this.reason === 'token_refused' && isTransient(this.status, this.code))
		);
	}
}
