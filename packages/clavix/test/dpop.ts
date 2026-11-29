/** A client's DPoP key (ES256 or Ed25519) and the proofs it signs. */
export interface DpopClient {
	readonly alg: 'ES256' | 'EdDSA';
	readonly jwk: JsonWebKey;
	readonly jkt: string;
	proof(input: {
		readonly method?: string;
		readonly url: string;
		readonly token?: string;
		readonly claims?: Record<string, unknown>;
		readonly header?: Record<string, unknown>;
	}): Promise<string>;
}

const encoder = new TextEncoder();

/**
 * RFC 7638 thumbprint, written out here on purpose: the specs must not
 * compute the expected value with the function they test.
 */
async function thumbprintOf(jwk: JsonWebKey): Promise<string> {
	const canonical =
		jwk.kty === 'EC'
			? `{"crv":"${jwk.crv}","kty":"EC","x":"${jwk.x}","y":"${jwk.y}"}`
			: `{"crv":"${jwk.crv}","kty":"OKP","x":"${jwk.x}"}`;
	const digest = await crypto.subtle.digest(
		'SHA-256',
		encoder.encode(canonical),
	);
	return Buffer.from(digest).toString('base64url');
}

const part = (value: unknown) =>
	Buffer.from(encoder.encode(JSON.stringify(value))).toString('base64url');

export async function dpopClient(
	alg: 'ES256' | 'EdDSA' = 'ES256',
): Promise<DpopClient> {
	const pair = (await (alg === 'ES256'
		? crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
				'sign',
				'verify',
			])
		: crypto.subtle.generateKey('Ed25519', true, [
				'sign',
				'verify',
			]))) as CryptoKeyPair;
	const exported = await crypto.subtle.exportKey('jwk', pair.publicKey);
	const jwk: JsonWebKey =
		alg === 'ES256'
			? {
					kty: 'EC',
					crv: 'P-256',
					x: exported.x as string,
					y: exported.y as string,
				}
			: { kty: 'OKP', crv: 'Ed25519', x: exported.x as string };
	return {
		alg,
		jwk,
		jkt: await thumbprintOf(jwk),
		async proof({ method = 'GET', url, token, claims = {}, header = {} }) {
			const ath =
				token === undefined
					? undefined
					: Buffer.from(
							await crypto.subtle.digest('SHA-256', encoder.encode(token)),
						).toString('base64url');
			const head = { typ: 'dpop+jwt', alg, jwk, ...header };
			const body = {
				jti: crypto.randomUUID(),
				htm: method,
				htu: url,
				iat: Math.floor(Date.now() / 1000),
				...(ath === undefined ? {} : { ath }),
				...claims,
			};
			const input = `${part(head)}.${part(body)}`;
			const signature = await crypto.subtle.sign(
				alg === 'ES256'
					? { name: 'ECDSA', hash: 'SHA-256' }
					: { name: 'Ed25519' },
				pair.privateKey,
				encoder.encode(input),
			);
			return `${input}.${Buffer.from(signature).toString('base64url')}`;
		},
	};
}
