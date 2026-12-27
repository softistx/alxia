/** Every refusal, with the HTTP status to answer with. */
export const OPERATOR_ERRORS = {
	FORBIDDEN: 403,
	NOT_FOUND: 404,
	ALREADY_OPERATOR: 409,
	LAST_OWNER: 409,
	ACCOUNT_NOT_FOUND: 404,
	ACCOUNT_DISABLED: 409,
	EMAIL_INVALID: 400,
	ROLE_INVALID: 400,
	EMAIL_NOT_VERIFIED: 403,
	EMAIL_MISMATCH: 403,
	INVITATION_INVALID: 404,
	INVITATION_NOT_PENDING: 409,
	INVITE_TOO_SOON: 429,
	PENDING_INVITATIONS_LIMIT: 409,
	TENANT_SUSPENDED: 403,
	ACCOUNTS_TIMEOUT: 503,
} as const;

export type OperatorErrorCode = keyof typeof OPERATOR_ERRORS;
export type OperatorErrorStatus = (typeof OPERATOR_ERRORS)[OperatorErrorCode];

/**
 * A refusal: a stable `code` to translate, the HTTP `status` to answer with
 * and, for the cooldown, `retryAfter` in whole seconds. The message is the
 * code: it holds no address and no token.
 */
export class OperatorError extends Error {
	readonly status: OperatorErrorStatus;
	readonly retryAfter: number | undefined;

	constructor(
		readonly code: OperatorErrorCode,
		retryAfter?: number,
	) {
		super(code);
		this.name = 'OperatorError';
		this.status = OPERATOR_ERRORS[code];
		this.retryAfter = retryAfter;
	}
}
