import type { JwtClaims, VerifyResult } from '../jwt';

/** Why a refused token fails: what `verify` says, `missing`, `claims`, and the step-up reason. */
export type CoreReason =
	| 'missing'
	| Exclude<VerifyResult, { ok: true }>['reason']
	| 'claims'
	| 'insufficient_user_authentication';

/** What an extension's `bound` step answers to refuse a verified token. */
export interface BearerRefusal<Extra extends string = string> {
	readonly reason: Extra;
	/** Added to the 401 (a `DPoP-Nonce`, say). */
	readonly headers?: Readonly<Record<string, string>>;
}

/** What an extension's `bound` step answers to let the request on, adding headers to its response. */
export interface BearerAccepted {
	/** Added to the response of the route (a fresh `DPoP-Nonce`, say). */
	readonly headers: Readonly<Record<string, string>>;
}

/**
 * Lets a layer above add an authorization scheme to `bearer()` (DPoP, RFC
 * 9449) without copying the guard: its tokens are read like bearer tokens,
 * checked once verified, and its refusals are worded by its own challenge.
 */
export interface BearerExtension<Extra extends string = never> {
	/** Authorization schemes read as a token beside `Bearer`, compared without case (`['DPoP']`). */
	readonly schemes: readonly string[];
	/**
	 * Runs once the token verified, before the schema: `undefined` lets the
	 * request on, `{ headers }` lets it on and adds them to the response, a
	 * refusal answers the 401 with its `reason` (and headers).
	 * `scheme` is `Bearer`, one of `schemes` as written there, or `cookie`.
	 */
	bound(input: {
		readonly request: Request;
		readonly token: string;
		readonly scheme: string;
		readonly claims: JwtClaims;
	}):
		| Promise<BearerRefusal<Extra> | BearerAccepted | undefined>
		| BearerRefusal<Extra>
		| BearerAccepted
		| undefined;
	/**
	 * The `WWW-Authenticate` value of a refusal, or `undefined` for the default
	 * (`Bearer`, or `Bearer error="invalid_token"`). `scheme` is the one the
	 * request used, when it sent a token.
	 */
	challenge(
		reason: CoreReason | Extra,
		scheme: string | undefined,
	): string | undefined;
}
