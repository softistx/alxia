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
	| 'token-cookie-too-large';

/**
 * What `callback` throws. `headers` holds the `Set-Cookie` that clears the
 * spent challenge: pass it when the route answers the failure, e.g.
 * `redirect('/sign-in?error=' + error.code, { headers: error.headers })`.
 */
export class OidcError extends Error {
	override readonly name = 'OidcError';
	/**
	 * Where a refused step-up goes back to: the `next` of a sign-in that asked for `acr_values`,
	 * so the visitor who is still signed in lands where they were. Unset for any other sign-in.
	 */
	next: string | undefined;
	constructor(
		readonly code: OidcErrorCode,
		message: string,
		readonly headers: Headers = new Headers(),
		options?: { readonly cause?: unknown },
	) {
		super(message, options);
	}
}
