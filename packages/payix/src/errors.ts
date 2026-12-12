/** A refusal or a failure of the Payix API. */
export class PayixError extends Error {
	override readonly name = 'PayixError';
	constructor(
		/** The HTTP status (0 when no answer came). */
		readonly status: number,
		/** The API's `error.code` (`invalid-input`, `idempotency-conflict`, …), or `unexpected-response` / `network`. */
		readonly code: string,
		message: string,
	) {
		super(message);
	}
}

export type PayixWebhookReason =
	| 'invalid-signature'
	| 'stale-timestamp'
	| 'malformed';

/** A webhook that must not be trusted. `reason` says why; the message never holds the secret or the body. */
export class PayixWebhookError extends Error {
	override readonly name = 'PayixWebhookError';
	constructor(
		readonly reason: PayixWebhookReason,
		message: string,
	) {
		super(message);
	}
}
