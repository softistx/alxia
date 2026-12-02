import type { BearerAccepted, BearerRefusal } from '@softistx/alxia-jwt';
import type { ResolvedDpop } from './options';
import { type DpopReason, verifyProof } from './proof';

/**
 * The token's `cnf.jkt`: `undefined` for a token with no key binding,
 * `null` when `cnf` is present but not a plain object, or has a `jkt` that
 * is not a non-empty string (so the guard does not depend on the verifier's
 * profile to refuse it).
 */
function boundKey(claims: {
	readonly cnf?: unknown;
}): string | null | undefined {
	const { cnf } = claims;
	if (cnf === undefined) return undefined;
	if (typeof cnf !== 'object' || cnf === null || Array.isArray(cnf)) {
		return null;
	}
	if (!('jkt' in cnf)) return undefined;
	return typeof cnf.jkt === 'string' && cnf.jkt !== '' ? cnf.jkt : null;
}

export interface BindingInput {
	/** The `DPoP` header value, or the proof a WebSocket's `connection_init` carries. */
	readonly proof: string | null;
	/** The method the proof names: the request's, or `GET` for a WebSocket handshake. */
	readonly method: string;
	/** The path the API receives (a proxy's stripped prefix is `dpop.base`'s). */
	readonly path: string;
	readonly token: string;
	/** `Bearer`, `DPoP` (as declared), or `cookie`. */
	readonly scheme: string;
	readonly claims: { readonly cnf?: unknown };
}

/**
 * What a verified token's key binding asks: `undefined` lets it on, an
 * `{ headers }` lets it on and carries a fresh `DPoP-Nonce`, a refusal names
 * its reason. A bound token read as a bearer is a stolen token (no proof was
 * given): `dpop_required`.
 */
export async function checkBinding(
	input: BindingInput,
	dpop: ResolvedDpop | undefined,
): Promise<BearerRefusal<DpopReason> | BearerAccepted | undefined> {
	const jkt = boundKey(input.claims);
	if (jkt === null) return { reason: 'dpop_malformed' };
	if (input.scheme !== 'DPoP') {
		return jkt === undefined ? undefined : { reason: 'dpop_required' };
	}
	if (dpop === undefined) return { reason: 'dpop_unsupported' };
	if (jkt === undefined) return { reason: 'dpop_unbound' };
	const proof = await verifyProof(
		{
			proof: input.proof,
			method: input.method,
			path: input.path,
			accessToken: input.token,
			jkt,
		},
		dpop,
	);
	const headers =
		proof.nonce === undefined ? undefined : { 'dpop-nonce': proof.nonce };
	if (proof.ok) return headers === undefined ? undefined : { headers };
	return {
		reason: proof.reason,
		...(headers === undefined ? {} : { headers }),
	};
}
