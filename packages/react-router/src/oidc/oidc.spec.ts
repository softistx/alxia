import { describe, expect, test } from 'bun:test';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { OidcError } from './errors';
import { oidcClient } from './oidc';

const ISSUER = 'https://id.test';
const APP = 'https://app.test';
const SECRET = 'x'.repeat(40);

const { privateKey, publicKey } = await generateKeyPair('RS256');
const jwk = {
	...(await exportJWK(publicKey)),
	kid: 'k1',
	alg: 'RS256',
	use: 'sig',
};

interface Fake {
	clock: number;
	tokenCalls: { grant: string; auth: string | null; body: URLSearchParams }[];
	claims: Record<string, unknown>;
	nonce: string;
	expiresIn: number;
	refreshRotates: boolean;
	endSession: boolean;
	refreshFails: boolean;
	refreshOmitsIdToken: boolean;
	revocation: boolean;
	revokeStatus: number;
	revokeCalls: { auth: string | null; body: URLSearchParams }[];
}

/** An issuer in process: discovery, keys and a token endpoint. */
function issuer(over: Partial<Fake> = {}) {
	const fake: Fake = {
		clock: 1_800_000_000_000,
		tokenCalls: [],
		claims: {},
		nonce: '',
		expiresIn: 300,
		refreshRotates: true,
		endSession: true,
		refreshFails: false,
		refreshOmitsIdToken: false,
		revocation: false,
		revokeStatus: 200,
		revokeCalls: [],
		...over,
	};
	let issued = 0;
	const sign = (claims: Record<string, unknown>) =>
		new SignJWT({
			iss: ISSUER,
			aud: 'app',
			sub: 'user-1',
			iat: Math.floor(fake.clock / 1000),
			exp: Math.floor(fake.clock / 1000) + 3600,
			nonce: fake.nonce,
			...fake.claims,
			...claims,
		})
			.setProtectedHeader({ alg: 'RS256', kid: 'k1' })
			.sign(privateKey);
	const handle = async (url: string, init?: RequestInit): Promise<Response> => {
		const { pathname } = new URL(url);
		if (pathname === '/.well-known/openid-configuration') {
			return Response.json({
				issuer: ISSUER,
				authorization_endpoint: `${ISSUER}/authorize`,
				token_endpoint: `${ISSUER}/token`,
				jwks_uri: `${ISSUER}/jwks`,
				...(fake.revocation && { revocation_endpoint: `${ISSUER}/revoke` }),
				...(fake.endSession && { end_session_endpoint: `${ISSUER}/logout` }),
			});
		}
		if (pathname === '/revoke') {
			const headers = init?.headers as Record<string, string>;
			fake.revokeCalls.push({
				auth: headers['authorization'] ?? null,
				body: new URLSearchParams(String(init?.body)),
			});
			return new Response(null, { status: fake.revokeStatus });
		}
		if (pathname === '/jwks') return Response.json({ keys: [jwk] });
		if (pathname === '/token') {
			const body = new URLSearchParams(String(init?.body));
			const headers = init?.headers as Record<string, string>;
			fake.tokenCalls.push({
				grant: body.get('grant_type') ?? '',
				auth: headers['authorization'] ?? null,
				body,
			});
			if (body.get('grant_type') === 'refresh_token' && fake.refreshFails) {
				return Response.json({ error: 'invalid_grant' }, { status: 400 });
			}
			issued++;
			const refresh =
				body.get('grant_type') === 'refresh_token' && !fake.refreshRotates
					? body.get('refresh_token')
					: `refresh-${issued}`;
			return Response.json({
				access_token: `access-${issued}`,
				token_type: 'Bearer',
				expires_in: fake.expiresIn,
				refresh_token: refresh,
				...(!(
					body.get('grant_type') === 'refresh_token' && fake.refreshOmitsIdToken
				) && {
					id_token: await sign({}),
				}),
			});
		}
		return new Response('not found', { status: 404 });
	};
	return { fake, handle, sign };
}

function relyingParty(
	fake: Fake,
	handle: ReturnType<typeof issuer>['handle'],
	extra = {},
) {
	return oidcClient({
		issuer: ISSUER,
		clientId: 'app',
		clientSecret: 's3cret/+',
		redirectUri: `${APP}/auth/callback`,
		secret: SECRET,
		name: 'app_oidc',
		secure: true,
		postLogoutRedirectUri: `${APP}/bye`,
		fetch: handle,
		now: () => fake.clock,
		...extra,
	});
}

const cookieHeader = (response: Response | Headers): string =>
	(response instanceof Response ? response.headers : response)
		.getSetCookie()
		.filter((line) => !/Max-Age=0/.test(line))
		.map((line) => line.split(';')[0])
		.join('; ');

/** Starts a sign-in and returns what the browser would send back to the callback. */
async function startSignIn(
	oidc: ReturnType<typeof relyingParty>,
	fake: Fake,
	next = '/orders?page=2',
) {
	const start = await oidc.signIn(
		new Request(`${APP}/sign-in?next=${encodeURIComponent(next)}`),
	);
	const target = new URL(start.headers.get('location') as string);
	fake.nonce = target.searchParams.get('nonce') as string;
	return { start, target, challenge: cookieHeader(start) };
}

const callbackRequest = (query: string, cookie: string) =>
	new Request(`${APP}/auth/callback?${query}`, { headers: { cookie } });

async function signedIn(over: Partial<Fake> = {}, extra = {}) {
	const { fake, handle } = issuer(over);
	const oidc = relyingParty(fake, handle, extra);
	const { target, challenge } = await startSignIn(oidc, fake);
	const state = target.searchParams.get('state');
	const done = await oidc.callback(
		callbackRequest(`code=abc&state=${state}`, challenge),
	);
	return { fake, handle, oidc, done, cookie: cookieHeader(done) };
}

const thrown = async (promise: Promise<unknown>): Promise<unknown> =>
	promise.then(
		() => {
			throw new Error('expected a rejection');
		},
		(error: unknown) => error,
	);

describe('oidc sign-in', () => {
	test('redirects to the authorization endpoint with PKCE S256, state and nonce in a __Host- cookie', async () => {
		const { fake, handle } = issuer();
		const oidc = relyingParty(fake, handle, { scopes: ['email'] });
		const { start, target } = await startSignIn(oidc, fake);
		expect(start.status).toBe(302);
		expect(target.origin + target.pathname).toBe(`${ISSUER}/authorize`);
		const q = target.searchParams;
		expect(q.get('response_type')).toBe('code');
		expect(q.get('client_id')).toBe('app');
		expect(q.get('redirect_uri')).toBe(`${APP}/auth/callback`);
		expect(q.get('scope')).toBe('openid email');
		expect(q.get('code_challenge_method')).toBe('S256');
		expect(q.get('code_challenge')).toMatch(/^[\w-]{43}$/);
		expect(q.get('state')?.length).toBeGreaterThan(30);
		const cookie = start.headers.getSetCookie()[0] as string;
		expect(cookie).toStartWith('__Host-app_oidc_flow=');
		expect(cookie).toMatch(/HttpOnly/);
		expect(cookie).toMatch(/Secure/);
		expect(cookie).toMatch(/Path=\//);
		expect(cookie).toMatch(/SameSite=Lax/);
		expect(cookie).not.toContain('Domain');
		// The verifier never travels in the URL.
		expect(target.toString()).not.toContain('code_verifier');
	});
});

describe('oidc callback', () => {
	test('happy path: exchanges the code with PKCE and client_secret_basic, sets the token cookie, lands on next', async () => {
		const { fake, oidc, done } = await signedIn();
		expect(done.status).toBe(302);
		expect(done.headers.get('location')).toBe('/orders?page=2');
		const cookies = done.headers.getSetCookie();
		const token = cookies.find((line) => line.startsWith('__Host-app_oidc='));
		expect(token).toMatch(/HttpOnly; Secure; SameSite=Lax/);
		expect(token).toMatch(/Path=\//);
		expect(cookies.some((l) => l.startsWith('__Host-app_oidc_flow=;'))).toBe(
			true,
		);
		// The tokens are sealed, not readable in the cookie.
		expect(decodeURIComponent(token as string)).not.toContain('access-1');
		const call = fake.tokenCalls[0];
		expect(call?.grant).toBe('authorization_code');
		expect(call?.auth).toBe(`Basic ${btoa('app:s3cret%2F%2B')}`);
		expect(call?.body.get('code')).toBe('abc');
		expect(call?.body.get('code_verifier')?.length).toBeGreaterThanOrEqual(43);
		expect(call?.body.get('redirect_uri')).toBe(`${APP}/auth/callback`);
		const user = await oidc.requireOidcUser(
			new Request(`${APP}/orders`, { headers: { cookie: cookieHeader(done) } }),
		);
		expect(user.claims.sub).toBe('user-1');
		expect(user.accessToken).toBe('access-1');
		expect([...user.headers]).toEqual([]);
	});

	test('a public client sends client_id in the body, no Authorization', async () => {
		const { fake } = await signedIn({}, { clientSecret: undefined });
		expect(fake.tokenCalls[0]?.auth).toBeNull();
		expect(fake.tokenCalls[0]?.body.get('client_id')).toBe('app');
	});

	test('an unsafe next falls back to /', async () => {
		const { fake, handle } = issuer();
		const oidc = relyingParty(fake, handle);
		const { target, challenge } = await startSignIn(oidc, fake, '//evil.test');
		const done = await oidc.callback(
			callbackRequest(
				`code=abc&state=${target.searchParams.get('state')}`,
				challenge,
			),
		);
		expect(done.headers.get('location')).toBe('/');
	});

	test('state mismatch is refused and the challenge cleared', async () => {
		const { fake, handle } = issuer();
		const oidc = relyingParty(fake, handle);
		const { challenge } = await startSignIn(oidc, fake);
		const error = (await thrown(
			oidc.callback(callbackRequest('code=abc&state=forged', challenge)),
		)) as OidcError;
		expect(error).toBeInstanceOf(OidcError);
		expect(error.code).toBe('state-mismatch');
		expect(error.headers.getSetCookie()[0]).toContain('Max-Age=0');
		expect(fake.tokenCalls).toHaveLength(0);
	});

	test('a missing challenge cookie is refused', async () => {
		const { fake, handle } = issuer();
		const oidc = relyingParty(fake, handle);
		const error = (await thrown(
			oidc.callback(callbackRequest('code=abc&state=x', '')),
		)) as OidcError;
		expect(error.code).toBe('missing-challenge');
	});

	test('a challenge from another secret is refused', async () => {
		const { fake, handle } = issuer();
		const other = relyingParty(fake, handle, { secret: 'y'.repeat(40) });
		const { target, challenge } = await startSignIn(other, fake);
		const oidc = relyingParty(fake, handle);
		const error = (await thrown(
			oidc.callback(
				callbackRequest(
					`code=abc&state=${target.searchParams.get('state')}`,
					challenge,
				),
			),
		)) as OidcError;
		expect(error.code).toBe('missing-challenge');
	});

	test('nonce mismatch is refused', async () => {
		const { fake, handle } = issuer();
		const oidc = relyingParty(fake, handle);
		const { target, challenge } = await startSignIn(oidc, fake);
		fake.nonce = 'another-nonce';
		const error = (await thrown(
			oidc.callback(
				callbackRequest(
					`code=abc&state=${target.searchParams.get('state')}`,
					challenge,
				),
			),
		)) as OidcError;
		expect(error.code).toBe('nonce-mismatch');
	});

	test('a wrong audience is refused', async () => {
		const { fake, handle } = issuer();
		const oidc = relyingParty(fake, handle, { clientId: 'someone-else' });
		const { target, challenge } = await startSignIn(oidc, fake);
		const error = (await thrown(
			oidc.callback(
				callbackRequest(
					`code=abc&state=${target.searchParams.get('state')}`,
					challenge,
				),
			),
		)) as OidcError;
		expect(error.code).toBe('invalid-id-token');
		expect(error.message).toContain('aud');
	});

	test('an expired id token is refused', async () => {
		const { fake, handle } = issuer({ claims: { exp: 1_700_000_000 } });
		const oidc = relyingParty(fake, handle);
		const { target, challenge } = await startSignIn(oidc, fake);
		const error = (await thrown(
			oidc.callback(
				callbackRequest(
					`code=abc&state=${target.searchParams.get('state')}`,
					challenge,
				),
			),
		)) as OidcError;
		expect(error.code).toBe('invalid-id-token');
		expect(error.message).toContain('exp');
	});

	test('a wrong issuer claim and a bad signature are refused', async () => {
		const { fake, handle } = issuer({ claims: { iss: 'https://evil.test' } });
		const oidc = relyingParty(fake, handle);
		const { target, challenge } = await startSignIn(oidc, fake);
		const error = (await thrown(
			oidc.callback(
				callbackRequest(
					`code=abc&state=${target.searchParams.get('state')}`,
					challenge,
				),
			),
		)) as OidcError;
		expect(error.code).toBe('invalid-id-token');
		// A token signed by another key.
		const other = await generateKeyPair('RS256');
		const forged = await new SignJWT({ nonce: fake.nonce })
			.setProtectedHeader({ alg: 'RS256', kid: 'k1' })
			.setIssuer(ISSUER)
			.setAudience('app')
			.setSubject('user-1')
			.setIssuedAt(Math.floor(fake.clock / 1000))
			.setExpirationTime(Math.floor(fake.clock / 1000) + 60)
			.sign(other.privateKey);
		const forging = relyingParty(fake, async (url, init) => {
			const response = await handle(url, init);
			return new URL(url).pathname === '/token'
				? Response.json({ access_token: 'a', id_token: forged })
				: response;
		});
		const again = await startSignIn(forging, fake);
		const bad = (await thrown(
			forging.callback(
				callbackRequest(
					`code=abc&state=${again.target.searchParams.get('state')}`,
					again.challenge,
				),
			),
		)) as OidcError;
		expect(bad.code).toBe('invalid-id-token');
	});

	test('an issuer error and a rejected code are reported', async () => {
		const { fake, handle } = issuer();
		const oidc = relyingParty(fake, handle);
		const { target, challenge } = await startSignIn(oidc, fake);
		const state = target.searchParams.get('state');
		const denied = (await thrown(
			oidc.callback(
				callbackRequest(`error=access_denied&state=${state}`, challenge),
			),
		)) as OidcError;
		expect(denied.code).toBe('provider-error');
		const rejecting = relyingParty(fake, async (url, init) =>
			new URL(url).pathname === '/token'
				? Response.json({ error: 'invalid_grant' }, { status: 400 })
				: handle(url, init),
		);
		const second = await startSignIn(rejecting, fake);
		const failed = (await thrown(
			rejecting.callback(
				callbackRequest(
					`code=abc&state=${second.target.searchParams.get('state')}`,
					second.challenge,
				),
			),
		)) as OidcError;
		expect(failed.code).toBe('token-exchange-failed');
		expect(failed.message).toContain('invalid_grant');
	});

	test('discovery naming another issuer is refused; discovery is cached', async () => {
		const { fake, handle } = issuer();
		let discoveries = 0;
		const counting = relyingParty(fake, async (url, init) => {
			if (url.endsWith('openid-configuration')) discoveries++;
			return handle(url, init);
		});
		await startSignIn(counting, fake);
		await startSignIn(counting, fake);
		expect(discoveries).toBe(1);
		const wrong = relyingParty(fake, handle, { issuer: 'https://other.test' });
		const error = (await thrown(
			wrong.signIn(new Request(`${APP}/sign-in`)),
		)) as OidcError;
		expect(error.code).toMatch(/discovery-failed|issuer-mismatch/);
	});
});

describe('requireOidcUser and refresh', () => {
	test('redirects to sign-in with a safe next when there is no cookie', async () => {
		const { fake, handle } = issuer();
		const oidc = relyingParty(fake, handle);
		const thrownResponse = (await thrown(
			oidc.requireOidcUser(new Request(`${APP}/orders?page=2`)),
		)) as Response;
		expect(thrownResponse.status).toBe(302);
		expect(thrownResponse.headers.get('location')).toBe(
			'/sign-in?next=%2Forders%3Fpage%3D2',
		);
	});

	test('a tampered cookie is cleared and signs out', async () => {
		const { oidc, cookie } = await signedIn();
		const tampered = cookie.replace(/(=\d+\.)(.)/, '$1X');
		const response = (await thrown(
			oidc.requireOidcUser(
				new Request(`${APP}/`, { headers: { cookie: tampered } }),
			),
		)) as Response;
		expect(response.headers.get('location')).toStartWith('/sign-in');
		expect(response.headers.getSetCookie()[0]).toContain('Max-Age=0');
	});

	test('refreshes before expiry, rotates the cookie, and single-flights parallel requests', async () => {
		const { fake, oidc, cookie } = await signedIn({ expiresIn: 120 });
		const request = () => new Request(`${APP}/`, { headers: { cookie } });
		expect(fake.tokenCalls).toHaveLength(1);
		fake.clock += 90_000; // 30 s left: inside the 60 s skew
		const [a, b] = await Promise.all([
			oidc.requireOidcUser(request()),
			oidc.requireOidcUser(request()),
		]);
		const refreshes = fake.tokenCalls.filter(
			(c) => c.grant === 'refresh_token',
		);
		expect(refreshes).toHaveLength(1);
		expect(refreshes[0]?.body.get('refresh_token')).toBe('refresh-1');
		expect(a.accessToken).toBe('access-2');
		expect(b.accessToken).toBe('access-2');
		expect(a.headers.getSetCookie()[0]).toStartWith('__Host-app_oidc=');
		// The rotated cookie holds the new refresh token.
		fake.clock += 100_000;
		const next = await oidc.requireOidcUser(
			new Request(`${APP}/`, { headers: { cookie: cookieHeader(a.headers) } }),
		);
		expect(next.accessToken).toBe('access-3');
		expect(fake.tokenCalls.at(-1)?.body.get('refresh_token')).toBe('refresh-2');
	});

	test('tokenParams ride on the code exchange and the refresh, and never override the flow', async () => {
		const { fake, oidc, cookie } = await signedIn(
			{ expiresIn: 120 },
			{
				tokenParams: {
					resource: 'https://app.example/api',
					grant_type: 'bogus',
					redirect_uri: 'https://evil.example/cb',
					client_secret: 'leak',
				},
			},
		);
		expect(fake.tokenCalls[0]?.grant).toBe('authorization_code');
		expect(fake.tokenCalls[0]?.body.get('redirect_uri')).toBe(
			`${APP}/auth/callback`,
		);
		expect(fake.tokenCalls[0]?.body.has('client_secret')).toBe(false);
		expect(fake.tokenCalls[0]?.body.get('resource')).toBe(
			'https://app.example/api',
		);
		fake.clock += 90_000;
		await oidc.requireOidcUser(new Request(`${APP}/`, { headers: { cookie } }));
		const refresh = fake.tokenCalls.at(-1);
		expect(refresh?.grant).toBe('refresh_token');
		expect(refresh?.body.get('resource')).toBe('https://app.example/api');
	});

	test('a refresh without an id token keeps the stored one though it expired', async () => {
		const { fake, oidc, cookie } = await signedIn({ expiresIn: 120 });
		fake.refreshOmitsIdToken = true;
		fake.clock += 4_000_000; // the id token (1 h) and the access token ended
		const user = await oidc.requireOidcUser(
			new Request(`${APP}/`, { headers: { cookie } }),
		);
		expect(user.accessToken).toBe('access-2');
		expect(user.claims.sub).toBe('user-1');
		expect(user.headers.getSetCookie()[0]).toStartWith('__Host-app_oidc=');
	});

	test('a failed refresh with an expired access token signs out', async () => {
		const { fake, oidc, cookie } = await signedIn({ expiresIn: 120 });
		fake.refreshFails = true;
		fake.clock += 200_000;
		const response = (await thrown(
			oidc.requireOidcUser(new Request(`${APP}/`, { headers: { cookie } })),
		)) as Response;
		expect(response.headers.get('location')).toStartWith('/sign-in');
		expect(
			await oidc.oidcUser(new Request(`${APP}/`, { headers: { cookie } })),
		).toBeNull();
	});

	test('a failed refresh keeps a still-valid access token', async () => {
		const { fake, oidc, cookie } = await signedIn({ expiresIn: 120 });
		fake.refreshFails = true;
		fake.clock += 90_000;
		const user = await oidc.requireOidcUser(
			new Request(`${APP}/`, { headers: { cookie } }),
		);
		expect(user.accessToken).toBe('access-1');
	});
});

describe('oidc logout', () => {
	test('redirects to end_session_endpoint with id_token_hint and clears the cookie', async () => {
		const { oidc, cookie } = await signedIn();
		const response = await oidc.logout(
			new Request(`${APP}/logout`, { headers: { cookie } }),
		);
		const target = new URL(response.headers.get('location') as string);
		expect(target.origin + target.pathname).toBe(`${ISSUER}/logout`);
		expect(target.searchParams.get('id_token_hint')?.split('.')).toHaveLength(
			3,
		);
		expect(target.searchParams.get('post_logout_redirect_uri')).toBe(
			`${APP}/bye`,
		);
		expect(target.searchParams.get('client_id')).toBe('app');
		expect(response.headers.getSetCookie()[0]).toMatch(
			/^__Host-app_oidc=; Max-Age=0/,
		);
	});

	test('without an end_session_endpoint it lands on the post-logout URI', async () => {
		const { oidc, cookie } = await signedIn({ endSession: false });
		const response = await oidc.logout(
			new Request(`${APP}/logout`, { headers: { cookie } }),
		);
		expect(response.headers.get('location')).toBe(`${APP}/bye`);
	});
});

describe('oidc logout with revokeOnLogout', () => {
	const out = (cookie: string) =>
		new Request(`${APP}/logout`, { headers: { cookie } });

	test('revokes the refresh token then the access token, with the token endpoint authentication', async () => {
		const { fake, oidc, cookie } = await signedIn(
			{ revocation: true },
			{ revokeOnLogout: true },
		);
		const response = await oidc.logout(out(cookie));
		expect(fake.revokeCalls.map((c) => c.body.get('token_type_hint'))).toEqual([
			'refresh_token',
			'access_token',
		]);
		expect(fake.revokeCalls.map((c) => c.body.get('token'))).toEqual([
			'refresh-1',
			'access-1',
		]);
		for (const call of fake.revokeCalls) {
			expect(call.auth).toBe(`Basic ${btoa('app:s3cret%2F%2B')}`);
		}
		expect(response.headers.get('location')).toStartWith(`${ISSUER}/logout`);
		expect(response.headers.getSetCookie()[0]).toMatch(/Max-Age=0/);
	});

	test('a public client sends client_id in the body', async () => {
		const { fake, oidc, cookie } = await signedIn(
			{ revocation: true },
			{ revokeOnLogout: true, clientSecret: undefined },
		);
		await oidc.logout(out(cookie));
		expect(fake.revokeCalls[0]?.auth).toBeNull();
		expect(fake.revokeCalls[0]?.body.get('client_id')).toBe('app');
	});

	test('a failed revoke still logs the user out and is reported', async () => {
		const errors: OidcError[] = [];
		const { fake, oidc, cookie } = await signedIn(
			{ revocation: true, revokeStatus: 500 },
			{ revokeOnLogout: true, onRevokeError: (e: OidcError) => errors.push(e) },
		);
		const response = await oidc.logout(out(cookie));
		expect(fake.revokeCalls).toHaveLength(2);
		expect(errors.map((e) => e.code)).toEqual([
			'revoke-failed',
			'revoke-failed',
		]);
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toStartWith(`${ISSUER}/logout`);
		expect(response.headers.getSetCookie()[0]).toMatch(/Max-Age=0/);
	});

	test('a network error on revoke still logs the user out', async () => {
		const { fake, handle } = issuer({ revocation: true });
		const errors: OidcError[] = [];
		const oidc = relyingParty(
			fake,
			async (url, init) => {
				if (url.endsWith('/revoke')) throw new TypeError('offline');
				return handle(url, init);
			},
			{ revokeOnLogout: true, onRevokeError: (e: OidcError) => errors.push(e) },
		);
		const { target, challenge } = await startSignIn(oidc, fake);
		const done = await oidc.callback(
			callbackRequest(
				`code=abc&state=${target.searchParams.get('state')}`,
				challenge,
			),
		);
		const response = await oidc.logout(out(cookieHeader(done)));
		expect(errors).toHaveLength(2);
		expect(response.headers.getSetCookie()[0]).toMatch(/Max-Age=0/);
	});

	test('a stalled revocation endpoint is aborted at revokeTimeoutMs and logout goes on', async () => {
		const { fake, handle } = issuer({ revocation: true });
		const errors: OidcError[] = [];
		let stalled = 0;
		const oidc = relyingParty(
			fake,
			(url, init) => {
				if (!url.endsWith('/revoke')) return handle(url, init);
				stalled++;
				return new Promise<Response>((_, reject) =>
					init?.signal?.addEventListener('abort', () =>
						reject(init.signal?.reason),
					),
				);
			},
			{
				revokeOnLogout: true,
				revokeTimeoutMs: 50,
				onRevokeError: (e: OidcError) => errors.push(e),
			},
		);
		const { target, challenge } = await startSignIn(oidc, fake);
		const done = await oidc.callback(
			callbackRequest(
				`code=abc&state=${target.searchParams.get('state')}`,
				challenge,
			),
		);
		const started = Date.now();
		const response = await oidc.logout(out(cookieHeader(done)));
		expect(Date.now() - started).toBeLessThan(1000);
		expect(stalled).toBe(1);
		expect(errors.map((e) => e.code)).toEqual(['revoke-failed']);
		expect(response.headers.get('location')).toStartWith(`${ISSUER}/logout`);
		expect(response.headers.getSetCookie()[0]).toMatch(/Max-Age=0/);
	});

	test('a fetcher that ignores the signal is cut at revokeTimeoutMs, and the access token is skipped', async () => {
		const { fake, handle } = issuer({ revocation: true });
		const errors: OidcError[] = [];
		let calls = 0;
		const oidc = relyingParty(
			fake,
			(url, init) => {
				if (!url.endsWith('/revoke')) return handle(url, init);
				calls++;
				return new Promise<Response>(() => {});
			},
			{
				revokeOnLogout: true,
				revokeTimeoutMs: 50,
				onRevokeError: (e: OidcError) => errors.push(e),
			},
		);
		const { target, challenge } = await startSignIn(oidc, fake);
		const done = await oidc.callback(
			callbackRequest(
				`code=abc&state=${target.searchParams.get('state')}`,
				challenge,
			),
		);
		const response = await oidc.logout(out(cookieHeader(done)));
		expect(calls).toBe(1);
		expect(errors.map((e) => e.code)).toEqual(['revoke-failed']);
		expect(response.headers.getSetCookie()[0]).toMatch(/Max-Age=0/);
	});

	test('revokeTimeoutMs must be a positive finite number', () => {
		const { fake, handle } = issuer();
		for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
			expect(() =>
				relyingParty(fake, handle, { revokeTimeoutMs: bad }),
			).toThrow(/revokeTimeoutMs/);
		}
	});

	test('without a revocation_endpoint nothing is called', async () => {
		const { fake, oidc, cookie } = await signedIn(
			{ revocation: false },
			{ revokeOnLogout: true },
		);
		const response = await oidc.logout(out(cookie));
		expect(fake.revokeCalls).toHaveLength(0);
		expect(response.headers.get('location')).toStartWith(`${ISSUER}/logout`);
	});

	test('off by default: the endpoint is not called', async () => {
		const { fake, oidc, cookie } = await signedIn({ revocation: true });
		await oidc.logout(out(cookie));
		expect(fake.revokeCalls).toHaveLength(0);
	});

	test('without a session cookie nothing is revoked', async () => {
		const { fake, oidc } = await signedIn(
			{ revocation: true },
			{ revokeOnLogout: true },
		);
		await oidc.logout(out(''));
		expect(fake.revokeCalls).toHaveLength(0);
	});
});

describe('token cookie size', () => {
	test('a JWT access token, a refresh token and an id token with groups fit under 4 KB', async () => {
		const { fake, handle } = issuer({
			claims: {
				name: 'A User',
				email: 'user@example.com',
				groups: Array.from({ length: 12 }, (_, i) => `group-${i}`),
			},
		});
		const big = await new SignJWT({
			scope: 'openid profile email offline_access',
			roles: ['a', 'b', 'c'],
		})
			.setProtectedHeader({ alg: 'RS256', kid: 'k1' })
			.setIssuer(ISSUER)
			.setSubject('user-1')
			.setIssuedAt()
			.setExpirationTime('5m')
			.sign(privateKey);
		const oidc = relyingParty(fake, async (url, init) => {
			const response = await handle(url, init);
			if (!url.endsWith('/token')) return response;
			const body = (await response.json()) as Record<string, string>;
			return Response.json({
				...body,
				access_token: big,
				refresh_token: 'r'.repeat(300),
			});
		});
		const { target, challenge } = await startSignIn(oidc, fake);
		const done = await oidc.callback(
			callbackRequest(
				`code=abc&state=${target.searchParams.get('state')}`,
				challenge,
			),
		);
		const token = done.headers
			.getSetCookie()
			.find((l) => l.startsWith('__Host-app_oidc=')) as string;
		expect(token.length).toBeLessThan(4096);
	});

	test('a cookie over 4 KB is refused loudly', async () => {
		const { fake, handle } = issuer();
		const oidc = relyingParty(fake, async (url, init) => {
			const response = await handle(url, init);
			if (!url.endsWith('/token')) return response;
			const body = (await response.json()) as Record<string, string>;
			return Response.json({ ...body, access_token: 'a'.repeat(5000) });
		});
		const { target, challenge } = await startSignIn(oidc, fake);
		const error = (await thrown(
			oidc.callback(
				callbackRequest(
					`code=abc&state=${target.searchParams.get('state')}`,
					challenge,
				),
			),
		)) as OidcError;
		expect(error.code).toBe('token-cookie-too-large');
	});
});

describe('oidcClient options', () => {
	test('discovery endpoints must be https (loopback excepted)', async () => {
		const { fake, handle } = issuer();
		const plain = relyingParty(fake, async (url, init) => {
			const response = await handle(url, init);
			if (!url.endsWith('openid-configuration')) return response;
			const body = (await response.json()) as Record<string, string>;
			return Response.json({ ...body, token_endpoint: 'http://id.test/token' });
		});
		const error = (await thrown(
			plain.signIn(new Request(`${APP}/sign-in`)),
		)) as OidcError;
		expect(error.code).toBe('discovery-failed');
	});

	test('a short secret throws', () => {
		expect(() =>
			relyingParty(issuer().fake, issuer().handle, { secret: 'short' }),
		).toThrow(/at least 32/);
	});
});
