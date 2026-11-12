/** A stub OIDC issuer for tests: a key pair, signed tokens, and a server with discovery and a JWKS per tenant. */
export interface TestKey {
	readonly kid: string;
	readonly pair: CryptoKeyPair;
	readonly jwk: JsonWebKey & { kid: string };
}

const encoder = new TextEncoder();
const part = (value: unknown) =>
	Buffer.from(encoder.encode(JSON.stringify(value))).toString('base64url');

export async function testKey(kid: string): Promise<TestKey> {
	const pair = (await crypto.subtle.generateKey(
		{ name: 'ECDSA', namedCurve: 'P-256' },
		true,
		['sign', 'verify'],
	)) as CryptoKeyPair;
	const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
	return { kid, pair, jwk: { ...jwk, kid } };
}

export async function signWith(
	key: TestKey,
	claims: Record<string, unknown>,
	header: Record<string, unknown> = { typ: 'at+jwt' },
): Promise<string> {
	const input = `${part({ alg: 'ES256', kid: key.kid, typ: 'JWT', ...header })}.${part(claims)}`;
	const signature = await crypto.subtle.sign(
		{ name: 'ECDSA', hash: 'SHA-256' },
		key.pair.privateKey,
		encoder.encode(input),
	);
	return `${input}.${Buffer.from(signature).toString('base64url')}`;
}

/** Tenants under `/<tenant>`, each with discovery and a JWKS of its own. */
export function issuerServer(
	tenantKeys: Map<string, object[]>,
	onRequest?: (pathname: string) => void,
) {
	const server = Bun.serve({
		port: 0,
		hostname: '127.0.0.1',
		fetch(request) {
			const url = new URL(request.url);
			onRequest?.(url.pathname);
			const [, tenant, ...rest] = url.pathname.split('/');
			const keys = tenantKeys.get(tenant ?? '');
			if (keys === undefined) return new Response('no', { status: 404 });
			const base = `${url.origin}/${tenant}`;
			const path = `/${rest.join('/')}`;
			if (path === '/.well-known/openid-configuration') {
				return Response.json({ issuer: base, jwks_uri: `${base}/jwks.json` });
			}
			if (path === '/jwks.json') return Response.json({ keys });
			return new Response('no', { status: 404 });
		},
	});
	return {
		server,
		issuerOf: (tenant: string) => `http://127.0.0.1:${server.port}/${tenant}`,
	};
}
