import {
	type BaseContext,
	check,
	defineMiddleware,
	type Empty,
	errorFormat,
	type Middleware,
	type Next,
	type Problem,
	problem,
	problemOf,
	type Reply,
	type StandardSchemaV1,
	type ValidationIssue,
} from '@softistx/alxia';
import type { UnauthorizedBody, Verifier } from '@softistx/alxia-jwt';
import { type DpopReason, type ResolvedDpop, verifyProof } from './dpop';
import type { ClavixPrincipal } from './principal';

/** The body of a Clavix 401: the reasons of `@softistx/alxia-jwt`'s, and the DPoP ones. */
export interface ClavixUnauthorizedBody {
	readonly error: 'unauthorized';
	readonly reason: UnauthorizedBody['reason'] | DpopReason;
	readonly issues?: readonly ValidationIssue[];
}

/** The 401 under `alxia({ errors: 'problem' })`. */
export type ClavixUnauthorizedProblem = Problem<
	401,
	Omit<ClavixUnauthorizedBody, 'error'>
>;

/** What `clavix().bearer()` makes: a middleware that gives `user`, or answers the 401. */
export type ClavixGuard = Middleware<
	Empty,
	Promise<
		| Reply<401, ClavixUnauthorizedBody | ClavixUnauthorizedProblem>
		| Next<{ user: ClavixPrincipal }>
	>
>;

export interface GuardOptions {
	readonly jwt: Verifier;
	readonly schema: StandardSchemaV1<unknown, ClavixPrincipal>;
	readonly cookie?: string;
	readonly dpop?: ResolvedDpop;
}

const ALGS = 'ES256 EdDSA';
const PROOF_REASONS = new Set<DpopReason>([
	'dpop_proof_missing',
	'dpop_proof_malformed',
	'dpop_proof_type',
	'dpop_proof_algorithm',
	'dpop_proof_key',
	'dpop_proof_signature',
	'dpop_proof_method',
	'dpop_proof_url',
	'dpop_proof_iat',
	'dpop_proof_jti',
	'dpop_proof_ath',
	'dpop_proof_thumbprint',
	'dpop_proof_replay',
]);

/** The token's `cnf.jkt`, when it has one. */
function boundKey(claims: { readonly cnf?: unknown }): string | undefined {
	const { cnf } = claims;
	if (typeof cnf !== 'object' || cnf === null) return undefined;
	const { jkt } = cnf as { jkt?: unknown };
	return typeof jkt === 'string' && jkt !== '' ? jkt : undefined;
}

/** The guard of `clavix().bearer()`: `Bearer` and, with `dpop`, `DPoP` tokens. */
export function guard(options: GuardOptions): ClavixGuard {
	return defineMiddleware(async function bearer(ctx, next) {
		const { request } = ctx;
		const header = request.headers.get('authorization') ?? '';
		const dpopToken = header.match(/^DPoP\s+(\S+)$/i)?.[1];
		let token = header.match(/^Bearer\s+(.+)$/i)?.[1] ?? dpopToken;
		let from: 'headers' | 'cookies' = 'headers';
		if (token === undefined && options.cookie !== undefined) {
			const cookies = new Bun.CookieMap(request.headers.get('cookie') ?? '');
			token = cookies.get(options.cookie) ?? undefined;
			from = 'cookies';
		}
		if (token === undefined) return refuse(ctx, options, 'missing');
		const verified = await options.jwt.verify(token);
		if (!verified.ok) return refuse(ctx, options, verified.reason);
		const jkt = boundKey(verified.claims);
		if (dpopToken !== undefined) {
			// the DPoP scheme: the token must be bound, and the proof must hold
			if (options.dpop === undefined || jkt === undefined) {
				return refuse(
					ctx,
					options,
					options.dpop === undefined ? 'dpop_required' : 'dpop_unbound',
				);
			}
			const url = new URL(request.url);
			const proof = await verifyProof(
				{
					proof: request.headers.get('dpop'),
					method: request.method,
					path: url.pathname,
					accessToken: dpopToken,
					jkt,
				},
				options.dpop,
			);
			if (!proof.ok)
				return refuse(ctx, options, proof.reason, { nonce: proof.nonce });
		} else if (jkt !== undefined) {
			// a bound token as a bearer is a stolen token: no proof was given
			return refuse(ctx, options, 'dpop_required');
		}
		const checked = await check(options.schema, verified.claims, from);
		if (!checked.ok)
			return refuse(ctx, options, 'claims', { issues: checked.issues });
		return next({ user: checked.value as ClavixPrincipal });
	});
}

/** The `WWW-Authenticate` value of a refusal (RFC 6750 section 3, RFC 9449 section 7.1). */
function challenge(
	options: GuardOptions,
	reason: ClavixUnauthorizedBody['reason'],
): string {
	const dpop = options.dpop !== undefined;
	if (reason === 'missing')
		return dpop ? `Bearer, DPoP algs="${ALGS}"` : 'Bearer';
	if (reason === 'dpop_required' || reason === 'dpop_unbound') {
		const description =
			reason === 'dpop_required'
				? 'the token is bound to a key: use the DPoP scheme with a proof'
				: 'the token is not bound to a key: use the Bearer scheme';
		return `DPoP error="invalid_token", error_description="${description}", algs="${ALGS}"`;
	}
	if (reason === 'dpop_nonce') {
		return `DPoP error="use_dpop_nonce", algs="${ALGS}"`;
	}
	if (PROOF_REASONS.has(reason as DpopReason)) {
		return `DPoP error="invalid_dpop_proof", algs="${ALGS}"`;
	}
	return 'Bearer error="invalid_token"';
}

/** The 401, with its challenge, in the format of the app that serves the request. */
function refuse(
	ctx: BaseContext,
	options: GuardOptions,
	reason: ClavixUnauthorizedBody['reason'],
	extra: {
		readonly nonce?: string | undefined;
		readonly issues?: readonly ValidationIssue[];
	} = {},
): Reply<401, ClavixUnauthorizedBody | ClavixUnauthorizedProblem> {
	const headers: Record<string, string> = {
		'www-authenticate': challenge(options, reason),
	};
	if (extra.nonce !== undefined) headers['dpop-nonce'] = extra.nonce;
	const answer = { headers };
	const why =
		extra.issues === undefined ? { reason } : { reason, issues: extra.issues };
	if (errorFormat(ctx) === 'problem') {
		const detail =
			reason === 'missing'
				? 'The request carries no bearer token'
				: `The access token is refused: ${reason}`;
		return problem(problemOf(ctx, { status: 401, detail, ...why }), answer);
	}
	return ctx.reply(401, { error: 'unauthorized', ...why }, answer);
}
