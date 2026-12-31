/** Why a relying-party step refused. */
export type OidcErrorCode =
	| 'discovery-failed'
	| 'missing-challenge'
	| 'challenge-expired'
	| 'provider-error'
	| 'issuer-mismatch'
	| 'state-mismatch'
	| 'missing-code'
	| 'token-exchange-failed'
	| 'invalid-id-token'
	| 'nonce-mismatch'
	| 'acr-mismatch'
	| 'subject-mismatch'
	| 'refresh-failed'
	| 'par-failed'
	| 'revoke-failed'
	| 'token-cookie-too-large'
	| 'rate-limited';

/**
 * What `callback` throws. `headers` holds the `Set-Cookie` that clears the
 * spent challenge: pass it when the route answers the failure, e.g.
 * `redirect('/sign-in?error=' + error.code, { headers: error.headers })`.
 * A `rate-limited` refusal (a route's `limit`, or the client's `sessionLimit`)
 * clears nothing: its `headers` hold `Retry-After` and `Cache-Control: no-store`.
 */
export class OidcError extends Error {
	override readonly name = 'OidcError';
	/**
	 * Where a refused step-up goes back to: the `next` of a sign-in that asked for `acr_values`,
	 * so the visitor who is still signed in lands where they were. Unset for any other sign-in.
	 */
	next: string | undefined;
	/**
	 * The issuer could not answer: it was not reached (a network error, an aborted call), or it answered
	 * 408, 429, a 5xx or an unreadable success, or a 404 from discovery, JWKS or (with no OAuth
	 * `error`) the token endpoint. Nothing was refused, so the same call may succeed later: keep
	 * the session and answer 503. `false` for every refusal, such as `invalid_grant`.
	 */
	readonly transient: boolean;
	/** Of a `rate-limited` refusal: the whole seconds to wait, when the limit said. */
	readonly retryAfterSeconds: number | undefined;
	constructor(
		readonly code: OidcErrorCode,
		message: string,
		readonly headers: Headers = new Headers(),
		options?: {
			readonly cause?: unknown;
			readonly transient?: boolean | undefined;
			readonly retryAfterSeconds?: number | undefined;
		},
	) {
		super(message, options);
		this.transient = options?.transient ?? false;
		this.retryAfterSeconds = options?.retryAfterSeconds;
	}
}

/**
 * A copy of a shared failure for one caller. One discovery or one refresh answers
 * several requests: each throws its own error, so what one adds to it (its
 * `Set-Cookie`, its `next`) never reaches another's answer.
 */
export function ownError(error: unknown): unknown {
	if (!(error instanceof OidcError)) return error;
	const copy = new OidcError(
		error.code,
		error.message,
		new Headers(error.headers),
		{
			cause: error.cause,
			transient: error.transient,
			retryAfterSeconds: error.retryAfterSeconds,
		},
	);
	copy.next = error.next;
	return copy;
}
