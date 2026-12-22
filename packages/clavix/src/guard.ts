import type { StandardSchemaV1 } from '@softistx/alxia';
import {
	type Bearer,
	type BearerExtension,
	bearer,
	type UnauthorizedBody,
	type UnauthorizedProblem,
	type UnavailableBody,
	type UnavailableProblem,
	type Verifier,
} from '@softistx/alxia-jwt';
import { type DpopReason, type ResolvedDpop, verifyProof } from './dpop';
import type { ClavixPrincipal } from './principal';

/** The body of a Clavix 401: the reasons of `@softistx/alxia-jwt`'s, and the DPoP ones. */
export type ClavixUnauthorizedBody = UnauthorizedBody<DpopReason>;

/** The 401 under `alxia({ errors: 'problem' })`. */
export type ClavixUnauthorizedProblem = UnauthorizedProblem<DpopReason>;

/** The body of the 503 a Clavix guard answers when the issuer's signing keys cannot be fetched. */
export type ClavixUnavailableBody = UnavailableBody;

/** The 503 under `alxia({ errors: 'problem' })`. */
export type ClavixUnavailableProblem = UnavailableProblem;

/** What `clavix().bearer()` makes: a middleware that gives `user`, answers the 401, or answers the 503 when the issuer's keys are unavailable. */
export type ClavixGuard = Bearer<
	StandardSchemaV1<unknown, ClavixPrincipal>,
	DpopReason
>;

export interface GuardOptions {
	readonly jwt: Verifier;
	readonly schema: StandardSchemaV1<unknown, ClavixPrincipal>;
	readonly cookie?: string | undefined;
	readonly dpop?: ResolvedDpop | undefined;
	/** Refuses a token with no `cnf.jkt`, and challenges with `DPoP` alone. Needs `dpop`. */
	readonly requireDpop?: boolean | undefined;
}

/**
 * The token's `cnf.jkt`: `undefined` for a token with no key binding,
 * `null` when `cnf` is present but not a plain object, or has a `jkt` that
 * is not a non-empty string (so the
 * guard does not depend on the verifier's profile to refuse it).
 */
export function boundKey(claims: {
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

const isProofReason = (reason: string): boolean =>
	reason.startsWith('dpop_proof_');

/** The DPoP half of the guard, as an extension of `@softistx/alxia-jwt`'s `bearer()`. */
function dpopExtension(
	dpop: ResolvedDpop | undefined,
	required: boolean,
): BearerExtension<DpopReason> {
	const algs = dpop?.algorithms.join(' ') ?? '';
	const scheme = (error: string, description?: string) =>
		`DPoP error="${error}"${description === undefined ? '' : `, error_description="${description}"`}, algs="${algs}"`;
	return {
		schemes: ['DPoP'],
		async bound({ request, token, scheme: used, claims }) {
			const jkt = boundKey(claims);
			if (jkt === null) return { reason: 'dpop_malformed' };
			if (required && jkt === undefined) {
				return { reason: 'dpop_binding_required' };
			}
			if (used !== 'DPoP') {
				// a bound token as a bearer is a stolen token: no proof was given
				return jkt === undefined ? undefined : { reason: 'dpop_required' };
			}
			if (dpop === undefined) return { reason: 'dpop_unsupported' };
			if (jkt === undefined) return { reason: 'dpop_unbound' };
			const proof = await verifyProof(
				{
					proof: request.headers.get('dpop'),
					method: request.method,
					path: new URL(request.url).pathname,
					accessToken: token,
					jkt,
				},
				dpop,
			);
			if (proof.ok) {
				return proof.nonce === undefined
					? undefined
					: { headers: { 'dpop-nonce': proof.nonce } };
			}
			return {
				reason: proof.reason,
				...(proof.nonce === undefined
					? {}
					: { headers: { 'dpop-nonce': proof.nonce } }),
			};
		},
		challenge(reason, used) {
			if (dpop === undefined) return undefined;
			if (reason === 'missing') {
				return required ? `DPoP algs="${algs}"` : `Bearer, DPoP algs="${algs}"`;
			}
			if (reason === 'dpop_binding_required') {
				return scheme(
					'invalid_token',
					'a token bound to a DPoP key is required',
				);
			}
			if (reason === 'dpop_required') {
				return scheme(
					'invalid_token',
					'the token is bound to a key: use the DPoP scheme with a proof',
				);
			}
			if (reason === 'dpop_unbound') {
				return scheme(
					'invalid_token',
					'the token is not bound to a key: use the Bearer scheme',
				);
			}
			if (reason === 'dpop_nonce') return scheme('use_dpop_nonce');
			if (isProofReason(reason)) return scheme('invalid_dpop_proof');
			// a token refused under the DPoP scheme is answered in that scheme
			const inDpop = required || used === 'DPoP';
			if (inDpop && reason !== 'insufficient_user_authentication') {
				return scheme('invalid_token');
			}
			return undefined;
		},
	};
}

/** The guard of `clavix().bearer()`: `Bearer` and, with `dpop`, `DPoP` tokens. */
export function guard(options: GuardOptions): ClavixGuard {
	return bearer({
		jwt: options.jwt,
		schema: options.schema,
		...(options.cookie === undefined ? {} : { cookie: options.cookie }),
		extension: dpopExtension(options.dpop, options.requireDpop === true),
	});
}
