const encoder = new TextEncoder();
const part = (value: unknown) =>
	Buffer.from(encoder.encode(JSON.stringify(value))).toString('base64url');

/** The URL a proof names: no query, no fragment (RFC 9449, 4.2). */
export const htuOf = (url: string) => {
	const parsed = new URL(url);
	return `${parsed.origin}${parsed.pathname}`;
};

export interface ProofInput {
	readonly method: string;
	readonly url: string;
	/** The access token the proof is bound to, for a call to a resource. */
	readonly accessToken?: string;
	/** The nonce the server last gave. */
	readonly nonce?: string;
}

/** Signs DPoP proofs (RFC 9449) with one ES256 key pair kept by the process. */
export interface ProofMaker {
	proof(input: ProofInput): Promise<string>;
}

/**
 * A `ProofMaker` on a key pair made on first use: the private key never
 * leaves the process, and a restart makes another (tokens are short-lived).
 */
export function proofMaker(now: () => number = Date.now): ProofMaker {
	let keys:
		| Promise<{ pair: CryptoKeyPair; jwk: Record<string, string> }>
		| undefined;
	const load = () =>
		(keys ??= (async () => {
			const pair = await crypto.subtle.generateKey(
				{ name: 'ECDSA', namedCurve: 'P-256' },
				false,
				['sign', 'verify'],
			);
			const { kty, crv, x, y } = await crypto.subtle.exportKey(
				'jwk',
				pair.publicKey,
			);
			return {
				pair,
				jwk: { kty: kty ?? '', crv: crv ?? '', x: x ?? '', y: y ?? '' },
			};
		})());
	return {
		async proof({ method, url, accessToken, nonce }) {
			const { pair, jwk } = await load();
			const input = `${part({ typ: 'dpop+jwt', alg: 'ES256', jwk })}.${part({
				jti: crypto.randomUUID(),
				htm: method,
				htu: htuOf(url),
				iat: Math.floor(now() / 1000),
				...(accessToken === undefined
					? {}
					: {
							ath: Buffer.from(
								await crypto.subtle.digest(
									'SHA-256',
									encoder.encode(accessToken),
								),
							).toString('base64url'),
						}),
				...(nonce === undefined ? {} : { nonce }),
			})}`;
			const signature = await crypto.subtle.sign(
				{ name: 'ECDSA', hash: 'SHA-256' },
				pair.privateKey,
				encoder.encode(input),
			);
			return `${input}.${Buffer.from(signature).toString('base64url')}`;
		},
	};
}
