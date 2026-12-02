import type { StandardSchemaV1 } from '@softistx/alxia';
import {
	type Bearer,
	type BearerExtension,
	bearer,
	type UnauthorizedBody,
	type UnauthorizedProblem,
	type Verifier,
} from '@softistx/alxia-jwt';
import { checkBinding, type DpopReason, type ResolvedDpop } from './dpop';
import type { ClavixPrincipal } from './principal';

/** The body of a Clavix 401: the reasons of `@softistx/alxia-jwt`'s, and the DPoP ones. */
export type ClavixUnauthorizedBody = UnauthorizedBody<DpopReason>;

/** The 401 under `alxia({ errors: 'problem' })`. */
export type ClavixUnauthorizedProblem = UnauthorizedProblem<DpopReason>;

/** What `clavix().bearer()` makes: a middleware that gives `user`, or answers the 401. */
export type ClavixGuard = Bearer<
	StandardSchemaV1<unknown, ClavixPrincipal>,
	DpopReason
>;

export interface GuardOptions {
	readonly jwt: Verifier;
	readonly schema: StandardSchemaV1<unknown, ClavixPrincipal>;
	readonly cookie?: string | undefined;
	readonly dpop?: ResolvedDpop | undefined;
}

const isProofReason = (reason: string): boolean =>
	reason.startsWith('dpop_proof_');

/** The DPoP half of the guard, as an extension of `@softistx/alxia-jwt`'s `bearer()`. */
function dpopExtension(
	dpop: ResolvedDpop | undefined,
): BearerExtension<DpopReason> {
	const algs = dpop?.algorithms.join(' ') ?? '';
	const scheme = (error: string, description?: string) =>
		`DPoP error="${error}"${description === undefined ? '' : `, error_description="${description}"`}, algs="${algs}"`;
	return {
		schemes: ['DPoP'],
		bound: ({ request, token, scheme, claims }) =>
			checkBinding(
				{
					proof: request.headers.get('dpop'),
					method: request.method,
					path: new URL(request.url).pathname,
					token,
					scheme,
					claims,
				},
				dpop,
			),
		challenge(reason, used) {
			if (dpop === undefined) return undefined;
			if (reason === 'missing') return `Bearer, DPoP algs="${algs}"`;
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
			if (used === 'DPoP' && reason !== 'insufficient_user_authentication') {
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
		extension: dpopExtension(options.dpop),
	});
}
