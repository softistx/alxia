/** The signature algorithms a DPoP proof may use (RFC 9449 section 4.2). */
export type DpopAlgorithm = 'ES256' | 'EdDSA';

/**
 * Remembers the `jti` of the proofs already accepted, so that a proof is
 * used once. `claim` records `key` for `ttlMs` and answers `true` the first
 * time, `false` while it is still remembered. It must be atomic across the
 * processes that serve the API (Redis `SET NX PX`), and it may throw: a store
 * that cannot answer refuses the request (a 503 is the app's to map), it
 * never lets a proof through unchecked.
 */
export interface DpopReplayStore {
	claim(key: string, ttlMs: number): Promise<boolean>;
}

/**
 * A replay store in the memory of this process: for tests and a single
 * instance only. Two instances behind a load balancer each have their own
 * memory, so a proof replayed on the other one is accepted: use
 * `redisDpopReplayStore` from `@softistx/alxia-redis` there.
 */
export function memoryDpopReplayStore(): DpopReplayStore {
	const seen = new Map<string, number>();
	return {
		async claim(key, ttlMs) {
			const now = Date.now();
			if (seen.size >= 1000) {
				for (const [stored, until] of seen)
					if (until <= now) seen.delete(stored);
			}
			const until = seen.get(key);
			if (until !== undefined && until > now) return false;
			seen.set(key, now + ttlMs);
			return true;
		},
	};
}

/**
 * The server nonce of RFC 9449 section 8: `issue` makes the nonce a client
 * must put in its next proof, `accepts` tells whether a nonce is still valid.
 */
export interface DpopNonce {
	issue(): string | Promise<string>;
	accepts(nonce: string): boolean | Promise<boolean>;
}

/**
 * A stateless nonce: a time stamp signed with `secret` (HMAC-SHA-256), valid
 * for `ttlMs` (5 minutes by default). Every instance sharing `secret` accepts
 * the nonces of the others, with nothing stored.
 */
export function hmacDpopNonce(options: {
	readonly secret: string;
	readonly ttlMs?: number;
}): DpopNonce {
	const ttlMs = options.ttlMs ?? 300_000;
	if (typeof options.secret !== 'string' || options.secret.length < 16) {
		throw new TypeError('clavix: the dpop nonce secret needs 16 characters');
	}
	const key = crypto.subtle.importKey(
		'raw',
		encoder.encode(options.secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign'],
	);
	const mac = async (stamp: string) =>
		Buffer.from(
			await crypto.subtle.sign('HMAC', await key, encoder.encode(stamp)),
		).toString('base64url');
	return {
		async issue() {
			const stamp = String(Date.now());
			return `${stamp}.${await mac(stamp)}`;
		},
		async accepts(nonce) {
			const [stamp, signature, ...rest] = nonce.split('.');
			if (stamp === undefined || signature === undefined || rest.length > 0) {
				return false;
			}
			if (!/^\d{1,16}$/.test(stamp)) return false;
			const age = Date.now() - Number(stamp);
			if (age < -1000 || age > ttlMs) return false;
			return timingSafeEqual(signature, await mac(stamp));
		},
	};
}

export interface DpopOptions {
	/**
	 * The origin clients use to reach the API (`https://api.example.com`), what
	 * a proof's `htu` must start with. Behind a proxy the request's own URL is
	 * the internal one: this is the public one, never read from a header.
	 */
	readonly origin: string;
	/** Where the `jti` of accepted proofs are remembered. `memoryDpopReplayStore()` for tests or one instance. */
	readonly replay: DpopReplayStore;
	/** Proof algorithms accepted, `['ES256', 'EdDSA']` by default. */
	readonly algorithms?: readonly DpopAlgorithm[];
	/** How old a proof's `iat` may be, in seconds. 60 by default. */
	readonly maxAgeSec?: number;
	/** How far ahead of this server's clock an `iat` may be, in seconds. 5 by default. */
	readonly clockSkewSec?: number;
	/** Asks clients for a server nonce (RFC 9449 section 8): `hmacDpopNonce({ secret })`. Off by default. */
	readonly nonce?: DpopNonce;
}

/** Why a request's DPoP check failed. */
export type DpopReason =
	| 'dpop_required'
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
	| 'dpop_nonce';

export interface ResolvedDpop {
	readonly origin: string;
	readonly replay: DpopReplayStore;
	readonly algorithms: readonly DpopAlgorithm[];
	readonly maxAgeSec: number;
	readonly clockSkewSec: number;
	readonly nonce: DpopNonce | undefined;
}

/** The options, checked, with their defaults. */
export function resolveDpop(options: DpopOptions): ResolvedDpop {
	let origin: string;
	try {
		const url = new URL(options.origin);
		if (url.pathname !== '/' || url.search !== '' || url.hash !== '') {
			throw new Error('not an origin');
		}
		origin = url.origin;
	} catch {
		throw new TypeError(
			`clavix: dpop.origin must be an origin such as "https://api.example.com", got ${JSON.stringify(options.origin)}`,
		);
	}
	if (
		typeof options.replay?.claim !== 'function' ||
		options.replay === undefined
	) {
		throw new TypeError('clavix: dpop.replay is required');
	}
	const algorithms = options.algorithms ?? ['ES256', 'EdDSA'];
	if (
		algorithms.length === 0 ||
		!algorithms.every((a) => a === 'ES256' || a === 'EdDSA')
	) {
		throw new TypeError('clavix: dpop.algorithms takes ES256, EdDSA or both');
	}
	const maxAgeSec = options.maxAgeSec ?? 60;
	const clockSkewSec = options.clockSkewSec ?? 5;
	if (!(maxAgeSec > 0) || !(clockSkewSec >= 0)) {
		throw new TypeError(
			'clavix: dpop.maxAgeSec must be positive and dpop.clockSkewSec not negative',
		);
	}
	return {
		origin,
		replay: options.replay,
		algorithms,
		maxAgeSec,
		clockSkewSec,
		nonce: options.nonce,
	};
}

export type ProofResult =
	| { readonly ok: true }
	| {
			readonly ok: false;
			readonly reason: DpopReason;
			/** Set with `dpop_nonce`: the nonce the client must use. */
			readonly nonce?: string;
	  };

const encoder = new TextEncoder();
const fail = (reason: DpopReason): ProofResult => ({ ok: false, reason });

function timingSafeEqual(a: string, b: string): boolean {
	const x = encoder.encode(a);
	const y = encoder.encode(b);
	if (x.length !== y.length) return false;
	let diff = 0;
	for (let i = 0; i < x.length; i++)
		diff |= (x[i] as number) ^ (y[i] as number);
	return diff === 0;
}

/** The members of a proof's header, claims and key that are read. */
type Fields = Partial<
	Record<
		| 'typ'
		| 'alg'
		| 'jwk'
		| 'htm'
		| 'htu'
		| 'iat'
		| 'jti'
		| 'ath'
		| 'nonce'
		| 'd'
		| 'kty'
		| 'crv'
		| 'x'
		| 'y',
		unknown
	>
>;

const isObject = (value: unknown): value is Fields =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

function decode(part: string): Fields | undefined {
	try {
		const value: unknown = JSON.parse(
			Buffer.from(part, 'base64url').toString('utf8'),
		);
		return isObject(value) ? value : undefined;
	} catch {
		return undefined;
	}
}

/** The public key of a proof's header, kept to its public members, and its algorithm's import parameters. */
function publicKey(
	jwk: Fields,
	alg: DpopAlgorithm,
):
	| { jwk: JsonWebKey; params: AlgorithmIdentifier | EcKeyImportParams }
	| undefined {
	if (jwk.d !== undefined) return undefined; // a private key has no place in a proof
	const text = (name: 'kty' | 'crv' | 'x' | 'y') =>
		typeof jwk[name] === 'string' ? (jwk[name] as string) : undefined;
	const [kty, crv, x, y] = [text('kty'), text('crv'), text('x'), text('y')];
	if (alg === 'ES256') {
		if (kty !== 'EC' || crv !== 'P-256' || !x || !y) return undefined;
		return {
			jwk: { kty, crv, x, y },
			params: { name: 'ECDSA', namedCurve: 'P-256' },
		};
	}
	if (kty !== 'OKP' || crv !== 'Ed25519' || !x) return undefined;
	return { jwk: { kty, crv, x }, params: { name: 'Ed25519' } };
}

/** The RFC 7638 thumbprint of a public JWK made by `publicKey`. */
export async function jwkThumbprint(jwk: JsonWebKey): Promise<string> {
	const members =
		jwk.kty === 'EC'
			? { crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y }
			: { crv: jwk.crv, kty: jwk.kty, x: jwk.x };
	const digest = await crypto.subtle.digest(
		'SHA-256',
		encoder.encode(JSON.stringify(members)),
	);
	return Buffer.from(digest).toString('base64url');
}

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

/**
 * Checks a DPoP proof against RFC 9449 section 4.3, in the cheap-to-costly
 * order, and remembers its `jti` last: a proof refused for anything else is
 * never recorded.
 */
export async function verifyProof(
	input: ProofInput,
	options: ResolvedDpop,
): Promise<ProofResult> {
	const { proof } = input;
	if (proof === null || proof === '') return fail('dpop_proof_missing');
	const parts = proof.split('.');
	if (parts.length !== 3) return fail('dpop_proof_malformed');
	const [head, body, signature] = parts as [string, string, string];
	const header = decode(head);
	const claims = decode(body);
	if (header === undefined || claims === undefined) {
		return fail('dpop_proof_malformed');
	}
	if (header.typ !== 'dpop+jwt') return fail('dpop_proof_type');
	const alg = header.alg;
	if (!options.algorithms.includes(alg as DpopAlgorithm)) {
		return fail('dpop_proof_algorithm');
	}
	if (!isObject(header.jwk)) return fail('dpop_proof_key');
	const key = publicKey(header.jwk, alg as DpopAlgorithm);
	if (key === undefined) return fail('dpop_proof_key');
	let valid = false;
	try {
		valid = await crypto.subtle.verify(
			alg === 'ES256'
				? { name: 'ECDSA', hash: 'SHA-256' }
				: { name: 'Ed25519' },
			await crypto.subtle.importKey('jwk', key.jwk, key.params, false, [
				'verify',
			]),
			Buffer.from(signature, 'base64url'),
			encoder.encode(`${head}.${body}`),
		);
	} catch {
		valid = false;
	}
	if (!valid) return fail('dpop_proof_signature');

	if (claims.htm !== input.method) return fail('dpop_proof_method');
	if (typeof claims.htu !== 'string' || !sameUrl(claims.htu, options, input)) {
		return fail('dpop_proof_url');
	}
	const nowSec = Date.now() / 1000;
	const { iat } = claims;
	if (
		typeof iat !== 'number' ||
		!Number.isFinite(iat) ||
		iat < nowSec - options.maxAgeSec ||
		iat > nowSec + options.clockSkewSec
	) {
		return fail('dpop_proof_iat');
	}
	if (typeof claims.jti !== 'string' || claims.jti === '') {
		return fail('dpop_proof_jti');
	}
	const hash = await crypto.subtle.digest(
		'SHA-256',
		encoder.encode(input.accessToken),
	);
	if (
		typeof claims.ath !== 'string' ||
		!timingSafeEqual(claims.ath, Buffer.from(hash).toString('base64url'))
	) {
		return fail('dpop_proof_ath');
	}
	if (!timingSafeEqual(await jwkThumbprint(key.jwk), input.jkt)) {
		return fail('dpop_proof_thumbprint');
	}
	if (options.nonce !== undefined) {
		const { nonce } = claims;
		if (typeof nonce !== 'string' || !(await options.nonce.accepts(nonce))) {
			return {
				ok: false,
				reason: 'dpop_nonce',
				nonce: await options.nonce.issue(),
			};
		}
	}
	// a proof is remembered for as long as its `iat` window lets it be replayed
	const ttlMs = (options.maxAgeSec + options.clockSkewSec) * 1000;
	const first = await options.replay.claim(`${input.jkt}:${claims.jti}`, ttlMs);
	return first ? { ok: true } : fail('dpop_proof_replay');
}

/** `htu` against the public origin and the request's path, ignoring query and fragment (RFC 9449 section 4.3). */
function sameUrl(
	htu: string,
	options: ResolvedDpop,
	input: ProofInput,
): boolean {
	try {
		const claimed = new URL(htu);
		const expected = new URL(input.path, options.origin);
		return (
			claimed.origin + claimed.pathname === expected.origin + expected.pathname
		);
	} catch {
		return false;
	}
}
