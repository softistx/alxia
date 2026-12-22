import { sameUrl } from './htu';
import {
	decode,
	encoder,
	type Fields,
	isObject,
	jwkThumbprint,
	type ProofKey,
	publicKey,
} from './jwk';
import { timingSafeEqual } from './nonce';
import type { DpopAlgorithm, ResolvedDpop } from './options';

/** Why a request's DPoP check failed. */
export type DpopReason =
	| 'dpop_required'
	| 'dpop_binding_required'
	| 'dpop_unsupported'
	| 'dpop_unbound'
	| 'dpop_proof_missing'
	| 'dpop_proof_malformed'
	| 'dpop_proof_type'
	| 'dpop_proof_algorithm'
	| 'dpop_proof_key'
	| 'dpop_proof_signature'
	| 'dpop_proof_method'
	| 'dpop_proof_url'
	| 'dpop_proof_iat'
	| 'dpop_proof_jti'
	| 'dpop_proof_ath'
	| 'dpop_proof_thumbprint'
	| 'dpop_proof_replay'
	| 'dpop_malformed'
	| 'dpop_nonce';

export type ProofResult =
	| {
			readonly ok: true;
			/** A fresh nonce to send as `DPoP-Nonce`: the accepted one is near its end. */
			readonly nonce?: string;
	  }
	| {
			readonly ok: false;
			readonly reason: DpopReason;
			/** Set with `dpop_nonce`: the nonce the client must use. */
			readonly nonce?: string;
	  };

export interface ProofInput {
	/** The `DPoP` header value. */
	readonly proof: string | null;
	/** The request's method. */
	readonly method: string;
	/** The request's path, as the client sent it. */
	readonly path: string;
	/** The access token the proof is bound to. */
	readonly accessToken: string;
	/** The token's `cnf.jkt`. */
	readonly jkt: string;
}

const MAX_JTI = 256;
/** A proof stays remembered a little past the end of its `iat` window. */
const REMEMBER_MARGIN_MS = 5000;
const fail = (reason: DpopReason): ProofResult => ({ ok: false, reason });

interface Parsed {
	readonly head: string;
	readonly body: string;
	readonly signature: string;
	readonly header: Fields;
	readonly claims: Fields;
}

/** The three parts of a proof, decoded, or the reason it is no JWT. */
function parse(proof: string): Parsed | DpopReason {
	const parts = proof.split('.');
	if (parts.length !== 3) return 'dpop_proof_malformed';
	const [head, body, signature] = parts as [string, string, string];
	const header = decode(head);
	const claims = decode(body);
	// `crit` names extensions this server does not know: RFC 7515 4.1.11 refuses them
	if (header === undefined || claims === undefined || 'crit' in header) {
		return 'dpop_proof_malformed';
	}
	return { head, body, signature, header, claims };
}

/**
 * The proof's key, once its header is right (`typ` exactly `dpop+jwt`, an
 * accepted `alg`, a public `jwk`) and its signature verifies with it.
 */
async function verifySignature(
	parsed: Parsed,
	algorithms: readonly DpopAlgorithm[],
): Promise<ProofKey | DpopReason> {
	const { header } = parsed;
	if (header.typ !== 'dpop+jwt') return 'dpop_proof_type';
	const alg = algorithms.find((a) => a === header.alg);
	if (alg === undefined) return 'dpop_proof_algorithm';
	if (!isObject(header.jwk)) return 'dpop_proof_key';
	const key = publicKey(header.jwk, alg);
	if (key === undefined) return 'dpop_proof_key';
	try {
		const valid = await crypto.subtle.verify(
			alg === 'ES256'
				? { name: 'ECDSA', hash: 'SHA-256' }
				: { name: 'Ed25519' },
			await crypto.subtle.importKey('jwk', key.jwk, key.params, false, [
				'verify',
			]),
			Buffer.from(parsed.signature, 'base64url'),
			encoder.encode(`${parsed.head}.${parsed.body}`),
		);
		return valid ? key : 'dpop_proof_signature';
	} catch {
		return 'dpop_proof_signature';
	}
}

/** The claims that tie the proof to this request and this token. */
async function checkClaims(
	claims: Fields,
	input: ProofInput,
	options: ResolvedDpop,
	key: ProofKey,
): Promise<DpopReason | { readonly jti: string }> {
	if (claims.htm !== input.method) return 'dpop_proof_method';
	if (
		typeof claims.htu !== 'string' ||
		!sameUrl(claims.htu, options.origin, input.path)
	) {
		return 'dpop_proof_url';
	}
	const nowSec = Date.now() / 1000;
	const { iat, jti } = claims;
	if (
		typeof iat !== 'number' ||
		!Number.isFinite(iat) ||
		iat < nowSec - options.maxAgeSec ||
		iat > nowSec + options.clockSkewSec
	) {
		return 'dpop_proof_iat';
	}
	if (typeof jti !== 'string' || jti === '' || jti.length > MAX_JTI) {
		return 'dpop_proof_jti';
	}
	const hash = await crypto.subtle.digest(
		'SHA-256',
		encoder.encode(input.accessToken),
	);
	if (
		typeof claims.ath !== 'string' ||
		!timingSafeEqual(claims.ath, Buffer.from(hash).toString('base64url'))
	) {
		return 'dpop_proof_ath';
	}
	if (!timingSafeEqual(await jwkThumbprint(key.jwk), input.jkt)) {
		return 'dpop_proof_thumbprint';
	}
	return { jti };
}

/**
 * Checks a DPoP proof against RFC 9449 section 4.3, in the cheap-to-costly
 * order, and remembers its `jti` last: a proof refused for anything else is
 * never recorded.
 */
export async function verifyProof(
	input: ProofInput,
	options: ResolvedDpop,
): Promise<ProofResult> {
	if (input.proof === null || input.proof === '') {
		return fail('dpop_proof_missing');
	}
	const parsed = parse(input.proof);
	if (typeof parsed === 'string') return fail(parsed);
	const key = await verifySignature(parsed, options.algorithms);
	if (typeof key === 'string') return fail(key);
	const checked = await checkClaims(parsed.claims, input, options, key);
	if (typeof checked === 'string') return fail(checked);
	let renewed: string | undefined;
	if (options.nonce !== undefined) {
		const { nonce } = parsed.claims;
		if (typeof nonce === 'string' && (await options.nonce.accepts(nonce))) {
			renewed = await options.nonce.renew?.(nonce);
		} else {
			return {
				ok: false,
				reason: 'dpop_nonce',
				nonce: await options.nonce.issue(),
			};
		}
	}
	const ttlMs =
		(options.maxAgeSec + options.clockSkewSec) * 1000 + REMEMBER_MARGIN_MS;
	const first = await options.replay.claim(
		`${input.jkt}:${checked.jti}`,
		ttlMs,
	);
	if (!first) return fail('dpop_proof_replay');
	return renewed === undefined ? { ok: true } : { ok: true, nonce: renewed };
}
