import { describe, expect, test } from 'bun:test';
import {
	EmbeddedJWK,
	exportJWK,
	generateKeyPair,
	jwtVerify,
	SignJWT,
} from 'jose';
import { OidcError } from './errors';
import { oidcClient } from './oidc';

const ISSUER = 'https://id.test';
const APP = 'https://app.test';
const RESOURCE = 'https://api.test/orders?page=2';
const SECRET = 'x'.repeat(40);

const { privateKey, publicKey } = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' };

interface Call {
	path: string;
	headers: Record<string, string>;
	body: URLSearchParams;
}

interface Stub {
	clock: number;
	nonce: string;
	calls: Call[];
	pushed: URLSearchParams[];
	requirePar: boolean;
	parEndpoint: boolean;
	parRefuses: boolean;
	revocation: boolean;
	/** The server answers use_dpop_nonce until a proof carries this nonce. */
	dpopNonce: string | undefined;
	tokenType: string;
	/** A resource that wants this nonce. */
	resourceNonce: string | undefined;
	resourceCalls: Record<string, string>[];
}

function server(over: Partial<Stub> = {}) {
	const stub: Stub = {
		clock: 1_800_000_000_000,
		nonce: '',
		calls: [],
		pushed: [],
		requirePar: false,
		parEndpoint: true,
		parRefuses: false,
		revocation: false,
		dpopNonce: undefined,
		tokenType: 'Bearer',
		resourceNonce: undefined,
		resourceCalls: [],
		...over,
	};
	let issued = 0;
	const proofNonce = async (proof: string | undefined) => {
		if (!proof) return undefined;
		const { payload } = await jwtVerify(proof, EmbeddedJWK, {
			typ: 'dpop+jwt',
			currentDate: new Date(stub.clock),
		});
		return payload['nonce'] as string | undefined;
	};
	const needNonce = () =>
		Response.json(
			{ error: 'use_dpop_nonce' },
			{ status: 400, headers: { 'DPoP-Nonce': stub.dpopNonce as string } },
		);
	const handle = async (url: string, init?: RequestInit): Promise<Response> => {
		const { pathname, origin } = new URL(url);
		const headers = Object.fromEntries(
			new Headers(init?.headers).entries(),
		) as Record<string, string>;
		if (origin === 'https://api.test') {
			stub.resourceCalls.push(headers);
			if (
				stub.resourceNonce &&
				(await proofNonce(headers['dpop'])) !== stub.resourceNonce
			) {
				return new Response(null, {
					status: 401,
					headers: {
						'WWW-Authenticate': 'DPoP error="use_dpop_nonce"',
						'DPoP-Nonce': stub.resourceNonce,
					},
				});
			}
			return Response.json({ ok: true });
		}
		if (pathname === '/.well-known/openid-configuration') {
			return Response.json({
				issuer: ISSUER,
				authorization_endpoint: `${ISSUER}/authorize`,
				token_endpoint: `${ISSUER}/token`,
				jwks_uri: `${ISSUER}/jwks`,
				...(stub.parEndpoint && {
					pushed_authorization_request_endpoint: `${ISSUER}/par`,
				}),
				...(stub.revocation && { revocation_endpoint: `${ISSUER}/revoke` }),
				require_pushed_authorization_requests: stub.requirePar,
				dpop_signing_alg_values_supported: ['ES256', 'EdDSA'],
			});
		}
		if (pathname === '/jwks') return Response.json({ keys: [jwk] });
		const body = new URLSearchParams(String(init?.body));
		stub.calls.push({ path: pathname, headers, body });
		if (
			stub.dpopNonce &&
			(await proofNonce(headers['dpop'])) !== stub.dpopNonce
		) {
			return needNonce();
		}
		if (pathname === '/par') {
			if (stub.parRefuses) {
				return Response.json({ error: 'invalid_request' }, { status: 400 });
			}
			stub.pushed.push(body);
			return Response.json(
				{ request_uri: 'urn:par:abc', expires_in: 60 },
				{ status: 201 },
			);
		}
		if (pathname === '/revoke') return new Response(null, { status: 200 });
		if (pathname === '/token') {
			issued++;
			const id = await new SignJWT({
				iss: ISSUER,
				aud: 'app',
				sub: 'user-1',
				iat: Math.floor(stub.clock / 1000),
				exp: Math.floor(stub.clock / 1000) + 3600,
				nonce: stub.nonce,
			})
				.setProtectedHeader({ alg: 'RS256', kid: 'k1' })
				.sign(privateKey);
			return Response.json({
				access_token: `access-${issued}`,
				token_type: stub.tokenType,
				expires_in: 300,
				refresh_token: `refresh-${issued}`,
				id_token: id,
			});
		}
		return new Response('not found', { status: 404 });
	};
	return { stub, handle };
}

const relyingParty = (
	stub: Stub,
	handle: (url: string, init?: RequestInit) => Promise<Response>,
	extra = {},
) =>
	oidcClient({
		issuer: ISSUER,
		clientId: 'app',
		clientSecret: 's3cret',
		redirectUri: `${APP}/auth/callback`,
		secret: SECRET,
		name: 'app_oidc',
		secure: true,
		fetch: handle,
		now: () => stub.clock,
		...extra,
	});

const cookiesOf = (response: Response) =>
	response.headers
		.getSetCookie()
		.filter((line) => !/Max-Age=0/.test(line))
		.map((line) => line.split(';')[0])
		.join('; ');

async function signIn(
	stub: Stub,
	handle: Parameters<typeof relyingParty>[1],
	extra = {},
) {
	const oidc = relyingParty(stub, handle, extra);
	const start = await oidc.signIn(new Request(`${APP}/sign-in`));
	const target = new URL(start.headers.get('location') as string);
	stub.nonce = (stub.pushed[0] ?? target.searchParams).get('nonce') as string;
	const done = await oidc.callback(
		new Request(
			`${APP}/auth/callback?code=abc&state=${(stub.pushed[0] ?? target.searchParams).get('state')}`,
			{
				headers: { cookie: cookiesOf(start) },
			},
		),
	);
	const cookie = cookiesOf(done);
	return { oidc, start, target, done, cookie };
}

const tokenCalls = (stub: Stub) =>
	stub.calls.filter((call) => call.path === '/token');

describe('pushed authorization requests', () => {
	test('auto: pushes when discovery requires it and redirects with client_id and request_uri alone', async () => {
		const { stub, handle } = server({ requirePar: true });
		const { target, done } = await signIn(stub, handle);
		expect(stub.pushed).toHaveLength(1);
		const [par] = stub.calls.filter((call) => call.path === '/par');
		expect(par?.headers['authorization']).toStartWith('Basic ');
		const sent = stub.pushed[0] as URLSearchParams;
		expect(sent.get('code_challenge_method')).toBe('S256');
		expect(sent.get('redirect_uri')).toBe(`${APP}/auth/callback`);
		expect(sent.get('scope')).toBe('openid profile email');
		expect([...target.searchParams.keys()].sort()).toEqual([
			'client_id',
			'request_uri',
		]);
		expect(target.searchParams.get('request_uri')).toBe('urn:par:abc');
		expect(done.status).toBe(302);
	});

	test('a public client pushes its client_id in the body', async () => {
		const { stub, handle } = server({ requirePar: true });
		await signIn(stub, handle, { clientSecret: undefined });
		const [par] = stub.calls.filter((call) => call.path === '/par');
		expect(par?.headers['authorization']).toBeUndefined();
		expect(par?.body.get('client_id')).toBe('app');
	});

	test('auto: sends the query as before when discovery does not require it', async () => {
		const { stub, handle } = server();
		const { target } = await signIn(stub, handle);
		expect(stub.pushed).toHaveLength(0);
		expect(target.searchParams.get('code_challenge')).toBeTruthy();
		expect(target.searchParams.get('request_uri')).toBeNull();
	});

	test('always pushes, never does not', async () => {
		const always = server();
		await signIn(always.stub, always.handle, { par: 'always' });
		expect(always.stub.pushed).toHaveLength(1);
		const never = server({ requirePar: true });
		const { target } = await signIn(never.stub, never.handle, { par: 'never' });
		expect(never.stub.pushed).toHaveLength(0);
		expect(target.searchParams.get('state')).toBeTruthy();
	});

	test('a refused push and a missing endpoint throw par-failed', async () => {
		const refused = server({ requirePar: true, parRefuses: true });
		const oidc = relyingParty(refused.stub, refused.handle);
		const error = await oidc
			.signIn(new Request(`${APP}/sign-in`))
			.catch((e) => e);
		expect(error).toBeInstanceOf(OidcError);
		expect(error.code).toBe('par-failed');
		expect(error.message).toContain('invalid_request');
		const missing = server({ requirePar: true, parEndpoint: false });
		const none = relyingParty(missing.stub, missing.handle);
		const failure = await none
			.signIn(new Request(`${APP}/sign-in`))
			.catch((e) => e);
		expect(failure.code).toBe('par-failed');
	});

	test('a wrong par option throws', () => {
		const { stub, handle } = server();
		expect(() => relyingParty(stub, handle, { par: 'sometimes' })).toThrow(
			TypeError,
		);
	});
});

describe('DPoP', () => {
	test('is off by default: no DPoP header, no binding', async () => {
		const { stub, handle } = server();
		const { oidc, cookie } = await signIn(stub, handle);
		expect(tokenCalls(stub)[0]?.headers['dpop']).toBeUndefined();
		const user = await oidc.oidcUser(new Request(APP, { headers: { cookie } }));
		expect(user?.dpop).toBeNull();
	});

	test('sends a proof at /token for the code and for the refresh, with the same key', async () => {
		const { stub, handle } = server({ tokenType: 'DPoP' });
		const { oidc, cookie } = await signIn(stub, handle, { dpop: {} });
		const [code] = tokenCalls(stub);
		const { payload, protectedHeader } = await jwtVerify(
			code?.headers['dpop'] as string,
			EmbeddedJWK,
			{ typ: 'dpop+jwt', currentDate: new Date(stub.clock) },
		);
		expect(protectedHeader.alg).toBe('ES256');
		expect(payload['htm']).toBe('POST');
		expect(payload['htu']).toBe(`${ISSUER}/token`);
		expect(payload['jti']).toBeTruthy();
		expect(payload['ath']).toBeUndefined();
		expect(protectedHeader.jwk).not.toHaveProperty('d');
		// The refresh, due once the access token nears its end.
		stub.clock += 290_000;
		const user = await oidc.oidcUser(new Request(APP, { headers: { cookie } }));
		expect(tokenCalls(stub)).toHaveLength(2);
		const refresh = await jwtVerify(
			tokenCalls(stub)[1]?.headers['dpop'] as string,
			EmbeddedJWK,
			{ typ: 'dpop+jwt', currentDate: new Date(stub.clock) },
		);
		expect(refresh.protectedHeader.jwk).toEqual(protectedHeader.jwk as object);
		expect(user?.dpop).not.toBeNull();
	});

	test('logout revokes both tokens with a DPoP proof of the session key', async () => {
		const { stub, handle } = server({ tokenType: 'DPoP', revocation: true });
		const { oidc, cookie } = await signIn(stub, handle, {
			dpop: {},
			revokeOnLogout: true,
		});
		await oidc.logout(new Request(`${APP}/logout`, { headers: { cookie } }));
		const revoked = stub.calls.filter((call) => call.path === '/revoke');
		expect(revoked.map((call) => call.body.get('token_type_hint'))).toEqual([
			'refresh_token',
			'access_token',
		]);
		const [code] = tokenCalls(stub);
		const first = await jwtVerify(
			code?.headers['dpop'] as string,
			EmbeddedJWK,
			{ typ: 'dpop+jwt', currentDate: new Date(stub.clock) },
		);
		for (const call of revoked) {
			const { payload, protectedHeader } = await jwtVerify(
				call.headers['dpop'] as string,
				EmbeddedJWK,
				{ typ: 'dpop+jwt', currentDate: new Date(stub.clock) },
			);
			expect(payload['htu']).toBe(`${ISSUER}/revoke`);
			expect(protectedHeader.jwk).toEqual(first.protectedHeader.jwk as object);
		}
	});

	test('EdDSA is chosen by the option', async () => {
		const { stub, handle } = server({ tokenType: 'DPoP' });
		await signIn(stub, handle, { dpop: { alg: 'EdDSA' } });
		const { protectedHeader } = await jwtVerify(
			tokenCalls(stub)[0]?.headers['dpop'] as string,
			EmbeddedJWK,
			{ currentDate: new Date(stub.clock) },
		);
		expect(protectedHeader.alg).toBe('EdDSA');
	});

	test('retries once with the DPoP-Nonce on use_dpop_nonce, and remembers it', async () => {
		const { stub, handle } = server({ tokenType: 'DPoP', dpopNonce: 'n-1' });
		const { oidc, cookie } = await signIn(stub, handle, { dpop: {} });
		expect(tokenCalls(stub)).toHaveLength(2);
		stub.clock += 290_000;
		await oidc.oidcUser(new Request(APP, { headers: { cookie } }));
		// The refresh carries the remembered nonce: no second retry.
		expect(tokenCalls(stub)).toHaveLength(3);
	});

	test('does not retry more than once', async () => {
		const { stub, handle } = server({ tokenType: 'DPoP', dpopNonce: 'n-1' });
		const inner = handle;
		let rotating = 0;
		const rotate = async (url: string, init?: RequestInit) => {
			if (new URL(url).pathname === '/token')
				stub.dpopNonce = `n-${++rotating}`;
			return inner(url, init);
		};
		const oidc = relyingParty(stub, rotate, { dpop: {} });
		const start = await oidc.signIn(new Request(`${APP}/sign-in`));
		const target = new URL(start.headers.get('location') as string);
		const error = await oidc
			.callback(
				new Request(
					`${APP}/auth/callback?code=abc&state=${target.searchParams.get('state')}`,
					{
						headers: { cookie: cookiesOf(start) },
					},
				),
			)
			.catch((e) => e);
		expect(error.code).toBe('token-exchange-failed');
		expect(tokenCalls(stub)).toHaveLength(2);
	});

	test('a push gets a proof too, and dpop_jkt binds the code', async () => {
		const { stub, handle } = server({ tokenType: 'DPoP', requirePar: true });
		await signIn(stub, handle, { dpop: {} });
		const [par] = stub.calls.filter((call) => call.path === '/par');
		expect(par?.headers['dpop']).toBeTruthy();
		expect(stub.pushed[0]?.get('dpop_jkt')).toMatch(/^[\w-]{43}$/);
	});

	test('a bearer answer leaves the session unbound', async () => {
		const { stub, handle } = server({ tokenType: 'Bearer' });
		const { oidc, cookie } = await signIn(stub, handle, { dpop: {} });
		const user = await oidc.oidcUser(new Request(APP, { headers: { cookie } }));
		expect(user?.dpop).toBeNull();
	});

	test('a dpop token type is refused when the option is off', async () => {
		const { stub, handle } = server({ tokenType: 'DPoP' });
		const error = await signIn(stub, handle).catch((e) => e);
		expect(error.code).toBe('token-exchange-failed');
	});

	test('user.dpop signs proofs for a resource (htm, htu without query, ath)', async () => {
		const { stub, handle } = server({ tokenType: 'DPoP' });
		const { oidc, cookie } = await signIn(stub, handle, { dpop: {} });
		const user = await oidc.requireOidcUser(
			new Request(APP, { headers: { cookie } }),
		);
		const headers = await user.dpop?.headers({ method: 'get', url: RESOURCE });
		expect(headers?.authorization).toBe(`DPoP ${user.accessToken}`);
		const { payload } = await jwtVerify(headers?.dpop as string, EmbeddedJWK, {
			typ: 'dpop+jwt',
			currentDate: new Date(stub.clock),
		});
		expect(payload['htm']).toBe('GET');
		expect(payload['htu']).toBe('https://api.test/orders');
		const digest = new Uint8Array(
			await crypto.subtle.digest(
				'SHA-256',
				new TextEncoder().encode(user.accessToken),
			),
		);
		expect(payload['ath']).toBe(Buffer.from(digest).toString('base64url'));
	});

	test('user.dpop.fetch retries a resource once on 401 use_dpop_nonce', async () => {
		const { stub, handle } = server({
			tokenType: 'DPoP',
			resourceNonce: 'r-1',
		});
		const { oidc, cookie } = await signIn(stub, handle, { dpop: {} });
		const user = await oidc.requireOidcUser(
			new Request(APP, { headers: { cookie } }),
		);
		const response = await user.dpop?.fetch(RESOURCE);
		expect(response?.status).toBe(200);
		expect(stub.resourceCalls).toHaveLength(2);
		expect(stub.resourceCalls[1]?.['authorization']).toBe(
			`DPoP ${user.accessToken}`,
		);
		await user.dpop?.fetch(RESOURCE);
		expect(stub.resourceCalls).toHaveLength(3);
	});
});
