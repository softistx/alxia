import type { DpopAlgorithm } from './options';

/** The members of a proof's header, claims and key that are read. */
export type Fields = Partial<
	Record<
		| 'typ'
		| 'alg'
		| 'jwk'
		| 'crit'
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

export const encoder = new TextEncoder();

export const isObject = (value: unknown): value is Fields =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

/** A JWT part as an object, or `undefined`. */
export function decode(part: string): Fields | undefined {
	try {
		const value: unknown = JSON.parse(
			Buffer.from(part, 'base64url').toString('utf8'),
		);
		return isObject(value) ? value : undefined;
	} catch {
		return undefined;
	}
}

export interface ProofKey {
	readonly jwk: JsonWebKey;
	readonly params: EcKeyImportParams | Algorithm;
}

/**
 * The public key of a proof's header, kept to its public members, with its
 * algorithm's import parameters; `undefined` for a private key, another
 * curve, or a key that does not fit `alg`.
 */
export function publicKey(
	jwk: Fields,
	alg: DpopAlgorithm,
): ProofKey | undefined {
	if (jwk.d !== undefined) return undefined;
	const text = (name: 'kty' | 'crv' | 'x' | 'y') => {
		const value = jwk[name];
		return typeof value === 'string' ? value : undefined;
	};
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
