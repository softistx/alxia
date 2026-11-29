import { describe, expect, test } from 'bun:test';
import { EmbeddedJWK, jwtVerify } from 'jose';
import {
	APP,
	cookiesOf,
	fakeIssuer,
	ISSUER,
} from '../../test/oidc/fake-issuer';
import { OidcError } from './errors';

/** Every call to the token endpoint, nonce retries included. */
const tokenCalls = (issuer: ReturnType<typeof fakeIssuer>) =>
	issuer.state.calls.filter((call) => call.path === '/token');

const RESOURCE = 'https://api.test/orders?page=2';

async function signIn(
	issuer: ReturnType<typeof fakeIssuer>,
	extra: Record<string, unknown> = {},
) {
	const oidc = issuer.client(extra);
	const start = await oidc.signIn(new Request(`${APP}/sign-in`));
	const target = new URL(start.headers.get('location') as string);
	const { pushed } = issuer.state;
	issuer.state.nonce = (pushed[0] ?? target.searchParams).get(
		'nonce',
	) as string;
	const done = await oidc.callback(
		new Request(
			`${APP}/auth/callback?code=abc&state=${(pushed[0] ?? target.searchParams).get('state')}`,
			{
				headers: { cookie: cookiesOf(start) },
			},
		),
	);
	const cookie = cookiesOf(done);
	return { oidc, start, target, done, cookie };
}

describe('pushed authorization requests', () => {
	test('auto: pushes when discovery requires it and redirects with client_id and request_uri alone', async () => {
		const issuer = fakeIssuer({ requirePar: true });
		const { target, done } = await signIn(issuer);
		expect(issuer.state.pushed).toHaveLength(1);
		const [par] = issuer.state.calls.filter((call) => call.path === '/par');
		expect(par?.headers['authorization']).toStartWith('Basic ');
		const sent = issuer.state.pushed[0] as URLSearchParams;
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
		const issuer = fakeIssuer({ requirePar: true });
		await signIn(issuer, { clientSecret: undefined });
		const [par] = issuer.state.calls.filter((call) => call.path === '/par');
		expect(par?.headers['authorization']).toBeUndefined();
		expect(par?.body.get('client_id')).toBe('app');
	});

	test('auto: sends the query as before when discovery does not require it', async () => {
		const issuer = fakeIssuer();
		const { target } = await signIn(issuer);
		expect(issuer.state.pushed).toHaveLength(0);
		expect(target.searchParams.get('code_challenge')).toBeTruthy();
		expect(target.searchParams.get('request_uri')).toBeNull();
	});

	test('always pushes, never does not', async () => {
		const always = fakeIssuer();
		await signIn(always, { par: 'always' });
		expect(always.state.pushed).toHaveLength(1);
		const never = fakeIssuer({ requirePar: true });
		const { target } = await signIn(never, { par: 'never' });
		expect(never.state.pushed).toHaveLength(0);
		expect(target.searchParams.get('state')).toBeTruthy();
	});

	test('a refused push and a missing endpoint throw par-failed', async () => {
		const refused = fakeIssuer({ requirePar: true, parRefuses: true });
		const oidc = refused.client();
		const error = await oidc
			.signIn(new Request(`${APP}/sign-in`))
			.catch((e) => e);
		expect(error).toBeInstanceOf(OidcError);
		expect(error.code).toBe('par-failed');
		expect(error.message).toContain('invalid_request');
		const missing = fakeIssuer({ requirePar: true, parEndpoint: false });
		const none = missing.client();
		const failure = await none
			.signIn(new Request(`${APP}/sign-in`))
			.catch((e) => e);
		expect(failure.code).toBe('par-failed');
	});

	test('a wrong par option throws', () => {
		const issuer = fakeIssuer();
		expect(() => issuer.client({ par: 'sometimes' })).toThrow(TypeError);
	});
});

describe('DPoP', () => {
	test('is off by default: no DPoP header, no binding', async () => {
		const issuer = fakeIssuer();
		const { oidc, cookie } = await signIn(issuer);
		expect(tokenCalls(issuer)[0]?.headers['dpop']).toBeUndefined();
		const user = await oidc.oidcUser(new Request(APP, { headers: { cookie } }));
		expect(user?.dpop).toBeNull();
	});

	test('sends a proof at /token for the code and for the refresh, with the same key', async () => {
		const issuer = fakeIssuer({ tokenType: 'DPoP' });
		const { oidc, cookie } = await signIn(issuer, { dpop: {} });
		const [code] = tokenCalls(issuer);
		const { payload, protectedHeader } = await jwtVerify(
			code?.headers['dpop'] as string,
			EmbeddedJWK,
			{ typ: 'dpop+jwt', currentDate: new Date(issuer.state.clock) },
		);
		expect(protectedHeader.alg).toBe('ES256');
		expect(payload['htm']).toBe('POST');
		expect(payload['htu']).toBe(`${ISSUER}/token`);
		expect(payload['jti']).toBeTruthy();
		expect(payload['ath']).toBeUndefined();
		expect(protectedHeader.jwk).not.toHaveProperty('d');
		// The refresh, due once the access token nears its end.
		issuer.state.clock += 290_000;
		const user = await oidc.oidcUser(new Request(APP, { headers: { cookie } }));
		expect(tokenCalls(issuer)).toHaveLength(2);
		const refresh = await jwtVerify(
			tokenCalls(issuer)[1]?.headers['dpop'] as string,
			EmbeddedJWK,
			{ typ: 'dpop+jwt', currentDate: new Date(issuer.state.clock) },
		);
		expect(refresh.protectedHeader.jwk).toEqual(protectedHeader.jwk as object);
		expect(user?.dpop).not.toBeNull();
	});

	test('logout revokes both tokens with a DPoP proof of the session key', async () => {
		const issuer = fakeIssuer({ tokenType: 'DPoP', revocation: true });
		const { oidc, cookie } = await signIn(issuer, {
			dpop: {},
			revokeOnLogout: true,
		});
		await oidc.logout(new Request(`${APP}/logout`, { headers: { cookie } }));
		const revoked = issuer.state.calls.filter(
			(call) => call.path === '/revoke',
		);
		expect(revoked.map((call) => call.body.get('token_type_hint'))).toEqual([
			'refresh_token',
			'access_token',
		]);
		const [code] = tokenCalls(issuer);
		const first = await jwtVerify(
			code?.headers['dpop'] as string,
			EmbeddedJWK,
			{ typ: 'dpop+jwt', currentDate: new Date(issuer.state.clock) },
		);
		for (const call of revoked) {
			const { payload, protectedHeader } = await jwtVerify(
				call.headers['dpop'] as string,
				EmbeddedJWK,
				{ typ: 'dpop+jwt', currentDate: new Date(issuer.state.clock) },
			);
			expect(payload['htu']).toBe(`${ISSUER}/revoke`);
			expect(protectedHeader.jwk).toEqual(first.protectedHeader.jwk as object);
		}
	});

	test('EdDSA is chosen by the option', async () => {
		const issuer = fakeIssuer({ tokenType: 'DPoP' });
		await signIn(issuer, { dpop: { alg: 'EdDSA' } });
		const { protectedHeader } = await jwtVerify(
			tokenCalls(issuer)[0]?.headers['dpop'] as string,
			EmbeddedJWK,
			{ currentDate: new Date(issuer.state.clock) },
		);
		expect(protectedHeader.alg).toBe('EdDSA');
	});

	test('retries once with the DPoP-Nonce on use_dpop_nonce, and remembers it', async () => {
		const issuer = fakeIssuer({ tokenType: 'DPoP', dpopNonce: 'n-1' });
		const { oidc, cookie } = await signIn(issuer, { dpop: {} });
		expect(tokenCalls(issuer)).toHaveLength(2);
		issuer.state.clock += 290_000;
		await oidc.oidcUser(new Request(APP, { headers: { cookie } }));
		// The refresh carries the remembered nonce: no second retry.
		expect(tokenCalls(issuer)).toHaveLength(3);
	});

	test('does not retry more than once', async () => {
		const issuer = fakeIssuer({ tokenType: 'DPoP', dpopNonce: 'n-1' });
		const inner = issuer.fetcher;
		let rotating = 0;
		const rotate = async (url: string, init?: RequestInit) => {
			if (new URL(url).pathname === '/token')
				issuer.state.dpopNonce = `n-${++rotating}`;
			return inner(url, init);
		};
		const oidc = issuer.client({ fetch: rotate, dpop: {} });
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
		expect(tokenCalls(issuer)).toHaveLength(2);
	});

	test('a push gets a proof too, and dpop_jkt binds the code', async () => {
		const issuer = fakeIssuer({ tokenType: 'DPoP', requirePar: true });
		await signIn(issuer, { dpop: {} });
		const [par] = issuer.state.calls.filter((call) => call.path === '/par');
		expect(par?.headers['dpop']).toBeTruthy();
		expect(issuer.state.pushed[0]?.get('dpop_jkt')).toMatch(/^[\w-]{43}$/);
	});

	test('a bearer answer leaves the session unbound', async () => {
		const issuer = fakeIssuer({ tokenType: 'Bearer' });
		const { oidc, cookie } = await signIn(issuer, { dpop: {} });
		const user = await oidc.oidcUser(new Request(APP, { headers: { cookie } }));
		expect(user?.dpop).toBeNull();
	});

	test('a dpop token type is refused when the option is off', async () => {
		const issuer = fakeIssuer({ tokenType: 'DPoP' });
		const error = await signIn(issuer).catch((e) => e);
		expect(error.code).toBe('token-exchange-failed');
	});

	test('user.dpop signs proofs for a resource (htm, htu without query, ath)', async () => {
		const issuer = fakeIssuer({ tokenType: 'DPoP' });
		const { oidc, cookie } = await signIn(issuer, { dpop: {} });
		const user = await oidc.requireOidcUser(
			new Request(APP, { headers: { cookie } }),
		);
		const headers = await user.dpop?.headers({ method: 'get', url: RESOURCE });
		expect(headers?.authorization).toBe(`DPoP ${user.accessToken}`);
		const { payload } = await jwtVerify(headers?.dpop as string, EmbeddedJWK, {
			typ: 'dpop+jwt',
			currentDate: new Date(issuer.state.clock),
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
		const issuer = fakeIssuer({
			tokenType: 'DPoP',
			resourceNonce: 'r-1',
		});
		const { oidc, cookie } = await signIn(issuer, { dpop: {} });
		const user = await oidc.requireOidcUser(
			new Request(APP, { headers: { cookie } }),
		);
		const response = await user.dpop?.fetch(RESOURCE);
		expect(response?.status).toBe(200);
		expect(issuer.state.resource).toHaveLength(2);
		expect(issuer.state.resource[1]?.headers['authorization']).toBe(
			`DPoP ${user.accessToken}`,
		);
		await user.dpop?.fetch(RESOURCE);
		expect(issuer.state.resource).toHaveLength(3);
	});
});
