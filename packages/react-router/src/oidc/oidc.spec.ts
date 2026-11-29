import { describe, expect, test } from 'bun:test';
import { generateKeyPair, SignJWT } from 'jose';
import {
	APP,
	cookiesOf as cookieHeader,
	type FakeIssuerOptions,
	fakeIssuer,
	ISSUER,
} from '../../test/oidc/fake-issuer';
import { OidcError } from './errors';

type Issuer = ReturnType<typeof fakeIssuer>;

/** The shared fake, with the end-session endpoint these specs expect. */
const open = (options: FakeIssuerOptions = {}) =>
	fakeIssuer({ endSession: true, ...options });

const relyingParty = (issuer: Issuer, extra: Record<string, unknown> = {}) =>
	issuer.client({
		clientSecret: 's3cret/+',
		postLogoutRedirectUri: `${APP}/bye`,
		...extra,
	});

/** A client whose fetcher is `fetch` (which usually wraps `issuer.fetcher`). */
const viaFetch = (
	issuer: Issuer,
	fetch: (url: string, init?: RequestInit) => Promise<Response>,
	extra: Record<string, unknown> = {},
) => relyingParty(issuer, { fetch, ...extra });

/** Starts a sign-in and returns what the browser would send back to the callback. */
async function startSignIn(
	oidc: ReturnType<typeof relyingParty>,
	issuer: Issuer,
	next = '/orders?page=2',
) {
	const start = await oidc.signIn(
		new Request(`${APP}/sign-in?next=${encodeURIComponent(next)}`),
	);
	const target = new URL(start.headers.get('location') as string);
	issuer.state.nonce = target.searchParams.get('nonce') as string;
	return { start, target, challenge: cookieHeader(start) };
}

const callbackRequest = (query: string, cookie: string) =>
	new Request(`${APP}/auth/callback?${query}`, { headers: { cookie } });

async function signedIn(over: FakeIssuerOptions = {}, extra = {}) {
	const issuer = open(over);
	const oidc = relyingParty(issuer, extra);
	const { target, challenge } = await startSignIn(oidc, issuer);
	const state = target.searchParams.get('state');
	const done = await oidc.callback(
		callbackRequest(`code=abc&state=${state}`, challenge),
	);
	return { issuer, oidc, done, cookie: cookieHeader(done) };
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
		const issuer = open();
		const oidc = relyingParty(issuer, { scopes: ['email'] });
		const { start, target } = await startSignIn(oidc, issuer);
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
		const { issuer, oidc, done } = await signedIn();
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
		const call = issuer.state.tokenCalls[0];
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
		const { issuer } = await signedIn({}, { clientSecret: undefined });
		expect(issuer.state.tokenCalls[0]?.auth).toBeNull();
		expect(issuer.state.tokenCalls[0]?.body.get('client_id')).toBe('app');
	});

	test('an unsafe next falls back to /', async () => {
		const issuer = open();
		const oidc = relyingParty(issuer);
		const { target, challenge } = await startSignIn(
			oidc,
			issuer,
			'//evil.test',
		);
		const done = await oidc.callback(
			callbackRequest(
				`code=abc&state=${target.searchParams.get('state')}`,
				challenge,
			),
		);
		expect(done.headers.get('location')).toBe('/');
	});

	test('state mismatch is refused and the challenge cleared', async () => {
		const issuer = open();
		const oidc = relyingParty(issuer);
		const { challenge } = await startSignIn(oidc, issuer);
		const error = (await thrown(
			oidc.callback(callbackRequest('code=abc&state=forged', challenge)),
		)) as OidcError;
		expect(error).toBeInstanceOf(OidcError);
		expect(error.code).toBe('state-mismatch');
		expect(error.headers.getSetCookie()[0]).toContain('Max-Age=0');
		expect(issuer.state.tokenCalls).toHaveLength(0);
	});

	test('a missing challenge cookie is refused', async () => {
		const issuer = open();
		const oidc = relyingParty(issuer);
		const error = (await thrown(
			oidc.callback(callbackRequest('code=abc&state=x', '')),
		)) as OidcError;
		expect(error.code).toBe('missing-challenge');
	});

	test('a challenge from another secret is refused', async () => {
		const issuer = open();
		const other = relyingParty(issuer, { secret: 'y'.repeat(40) });
		const { target, challenge } = await startSignIn(other, issuer);
		const oidc = relyingParty(issuer);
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
		const issuer = open();
		const oidc = relyingParty(issuer);
		const { target, challenge } = await startSignIn(oidc, issuer);
		issuer.state.nonce = 'another-nonce';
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
		const issuer = open();
		const oidc = relyingParty(issuer, { clientId: 'someone-else' });
		const { target, challenge } = await startSignIn(oidc, issuer);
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
		const issuer = open({ claims: { exp: 1_700_000_000 } });
		const oidc = relyingParty(issuer);
		const { target, challenge } = await startSignIn(oidc, issuer);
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
		const issuer = open({ claims: { iss: 'https://evil.test' } });
		const oidc = relyingParty(issuer);
		const { target, challenge } = await startSignIn(oidc, issuer);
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
		const forged = await new SignJWT({ nonce: issuer.state.nonce })
			.setProtectedHeader({ alg: 'RS256', kid: 'k1' })
			.setIssuer(ISSUER)
			.setAudience('app')
			.setSubject('user-1')
			.setIssuedAt(Math.floor(issuer.state.clock / 1000))
			.setExpirationTime(Math.floor(issuer.state.clock / 1000) + 60)
			.sign(other.privateKey);
		const forging = viaFetch(issuer, async (url, init) => {
			const response = await issuer.fetcher(url, init);
			return new URL(url).pathname === '/token'
				? Response.json({ access_token: 'a', id_token: forged })
				: response;
		});
		const again = await startSignIn(forging, issuer);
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
		const issuer = open();
		const oidc = relyingParty(issuer);
		const { target, challenge } = await startSignIn(oidc, issuer);
		const state = target.searchParams.get('state');
		const denied = (await thrown(
			oidc.callback(
				callbackRequest(`error=access_denied&state=${state}`, challenge),
			),
		)) as OidcError;
		expect(denied.code).toBe('provider-error');
		const rejecting = viaFetch(issuer, async (url, init) =>
			new URL(url).pathname === '/token'
				? Response.json({ error: 'invalid_grant' }, { status: 400 })
				: issuer.fetcher(url, init),
		);
		const second = await startSignIn(rejecting, issuer);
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
		const issuer = open();
		let discoveries = 0;
		const counting = viaFetch(issuer, async (url, init) => {
			if (url.endsWith('openid-configuration')) discoveries++;
			return issuer.fetcher(url, init);
		});
		await startSignIn(counting, issuer);
		await startSignIn(counting, issuer);
		expect(discoveries).toBe(1);
		const wrong = relyingParty(issuer, { issuer: 'https://other.test' });
		const error = (await thrown(
			wrong.signIn(new Request(`${APP}/sign-in`)),
		)) as OidcError;
		expect(error.code).toMatch(/discovery-failed|issuer-mismatch/);
	});
});

describe('requireOidcUser and refresh', () => {
	test('redirects to sign-in with a safe next when there is no cookie', async () => {
		const issuer = open();
		const oidc = relyingParty(issuer);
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
		const { issuer, oidc, cookie } = await signedIn({ expiresIn: 120 });
		const request = () => new Request(`${APP}/`, { headers: { cookie } });
		expect(issuer.state.tokenCalls).toHaveLength(1);
		issuer.state.clock += 90_000; // 30 s left: inside the 60 s skew
		const [a, b] = await Promise.all([
			oidc.requireOidcUser(request()),
			oidc.requireOidcUser(request()),
		]);
		const refreshes = issuer.state.tokenCalls.filter(
			(c) => c.grant === 'refresh_token',
		);
		expect(refreshes).toHaveLength(1);
		expect(refreshes[0]?.body.get('refresh_token')).toBe('refresh-1');
		expect(a.accessToken).toBe('access-2');
		expect(b.accessToken).toBe('access-2');
		expect(a.headers.getSetCookie()[0]).toStartWith('__Host-app_oidc=');
		// The rotated cookie holds the new refresh token.
		issuer.state.clock += 100_000;
		const next = await oidc.requireOidcUser(
			new Request(`${APP}/`, { headers: { cookie: cookieHeader(a.headers) } }),
		);
		expect(next.accessToken).toBe('access-3');
		expect(issuer.state.tokenCalls.at(-1)?.body.get('refresh_token')).toBe(
			'refresh-2',
		);
	});

	test('tokenParams ride on the code exchange and the refresh, and never override the flow', async () => {
		const { issuer, oidc, cookie } = await signedIn(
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
		expect(issuer.state.tokenCalls[0]?.grant).toBe('authorization_code');
		expect(issuer.state.tokenCalls[0]?.body.get('redirect_uri')).toBe(
			`${APP}/auth/callback`,
		);
		expect(issuer.state.tokenCalls[0]?.body.has('client_secret')).toBe(false);
		expect(issuer.state.tokenCalls[0]?.body.get('resource')).toBe(
			'https://app.example/api',
		);
		issuer.state.clock += 90_000;
		await oidc.requireOidcUser(new Request(`${APP}/`, { headers: { cookie } }));
		const refresh = issuer.state.tokenCalls.at(-1);
		expect(refresh?.grant).toBe('refresh_token');
		expect(refresh?.body.get('resource')).toBe('https://app.example/api');
	});

	test('a refresh without an id token keeps the stored one though it expired', async () => {
		const { issuer, oidc, cookie } = await signedIn({ expiresIn: 120 });
		issuer.state.refreshOmitsIdToken = true;
		issuer.state.clock += 4_000_000; // the id token (1 h) and the access token ended
		const user = await oidc.requireOidcUser(
			new Request(`${APP}/`, { headers: { cookie } }),
		);
		expect(user.accessToken).toBe('access-2');
		expect(user.claims.sub).toBe('user-1');
		expect(user.headers.getSetCookie()[0]).toStartWith('__Host-app_oidc=');
	});

	test('a failed refresh with an expired access token signs out', async () => {
		const { issuer, oidc, cookie } = await signedIn({ expiresIn: 120 });
		issuer.state.refreshFails = true;
		issuer.state.clock += 200_000;
		const response = (await thrown(
			oidc.requireOidcUser(new Request(`${APP}/`, { headers: { cookie } })),
		)) as Response;
		expect(response.headers.get('location')).toStartWith('/sign-in');
		expect(
			await oidc.oidcUser(new Request(`${APP}/`, { headers: { cookie } })),
		).toBeNull();
	});

	test('a failed refresh keeps a still-valid access token', async () => {
		const { issuer, oidc, cookie } = await signedIn({ expiresIn: 120 });
		issuer.state.refreshFails = true;
		issuer.state.clock += 90_000;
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
		const { issuer, oidc, cookie } = await signedIn(
			{ revocation: true },
			{ revokeOnLogout: true },
		);
		const response = await oidc.logout(out(cookie));
		expect(
			issuer.state.revokeCalls.map((c) => c.body.get('token_type_hint')),
		).toEqual(['refresh_token', 'access_token']);
		expect(issuer.state.revokeCalls.map((c) => c.body.get('token'))).toEqual([
			'refresh-1',
			'access-1',
		]);
		for (const call of issuer.state.revokeCalls) {
			expect(call.auth).toBe(`Basic ${btoa('app:s3cret%2F%2B')}`);
		}
		expect(response.headers.get('location')).toStartWith(`${ISSUER}/logout`);
		expect(response.headers.getSetCookie()[0]).toMatch(/Max-Age=0/);
	});

	test('a public client sends client_id in the body', async () => {
		const { issuer, oidc, cookie } = await signedIn(
			{ revocation: true },
			{ revokeOnLogout: true, clientSecret: undefined },
		);
		await oidc.logout(out(cookie));
		expect(issuer.state.revokeCalls[0]?.auth).toBeNull();
		expect(issuer.state.revokeCalls[0]?.body.get('client_id')).toBe('app');
	});

	test('a failed revoke still logs the user out and is reported', async () => {
		const errors: OidcError[] = [];
		const { issuer, oidc, cookie } = await signedIn(
			{ revocation: true, revokeStatus: 500 },
			{ revokeOnLogout: true, onRevokeError: (e: OidcError) => errors.push(e) },
		);
		const response = await oidc.logout(out(cookie));
		expect(issuer.state.revokeCalls).toHaveLength(2);
		expect(errors.map((e) => e.code)).toEqual([
			'revoke-failed',
			'revoke-failed',
		]);
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toStartWith(`${ISSUER}/logout`);
		expect(response.headers.getSetCookie()[0]).toMatch(/Max-Age=0/);
	});

	test('a network error on revoke still logs the user out', async () => {
		const issuer = open({ revocation: true });
		const errors: OidcError[] = [];
		const oidc = viaFetch(
			issuer,
			async (url, init) => {
				if (url.endsWith('/revoke')) throw new TypeError('offline');
				return issuer.fetcher(url, init);
			},
			{ revokeOnLogout: true, onRevokeError: (e: OidcError) => errors.push(e) },
		);
		const { target, challenge } = await startSignIn(oidc, issuer);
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
		const issuer = open({ revocation: true });
		const errors: OidcError[] = [];
		let stalled = 0;
		const oidc = viaFetch(
			issuer,
			(url, init) => {
				if (!url.endsWith('/revoke')) return issuer.fetcher(url, init);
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
		const { target, challenge } = await startSignIn(oidc, issuer);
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
		const issuer = open({ revocation: true });
		const errors: OidcError[] = [];
		let calls = 0;
		const oidc = viaFetch(
			issuer,
			(url, init) => {
				if (!url.endsWith('/revoke')) return issuer.fetcher(url, init);
				calls++;
				return new Promise<Response>(() => {});
			},
			{
				revokeOnLogout: true,
				revokeTimeoutMs: 50,
				onRevokeError: (e: OidcError) => errors.push(e),
			},
		);
		const { target, challenge } = await startSignIn(oidc, issuer);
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
		const issuer = open();
		for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
			expect(() => relyingParty(issuer, { revokeTimeoutMs: bad })).toThrow(
				/revokeTimeoutMs/,
			);
		}
	});

	test('without a revocation_endpoint nothing is called', async () => {
		const { issuer, oidc, cookie } = await signedIn(
			{ revocation: false },
			{ revokeOnLogout: true },
		);
		const response = await oidc.logout(out(cookie));
		expect(issuer.state.revokeCalls).toHaveLength(0);
		expect(response.headers.get('location')).toStartWith(`${ISSUER}/logout`);
	});

	test('off by default: the endpoint is not called', async () => {
		const { issuer, oidc, cookie } = await signedIn({ revocation: true });
		await oidc.logout(out(cookie));
		expect(issuer.state.revokeCalls).toHaveLength(0);
	});

	test('without a session cookie nothing is revoked', async () => {
		const { issuer, oidc } = await signedIn(
			{ revocation: true },
			{ revokeOnLogout: true },
		);
		await oidc.logout(out(''));
		expect(issuer.state.revokeCalls).toHaveLength(0);
	});
});

describe('token cookie size', () => {
	test('a JWT access token, a refresh token and an id token with groups fit under 4 KB', async () => {
		const issuer = open({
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
			.sign((await generateKeyPair('RS256')).privateKey);
		const oidc = viaFetch(issuer, async (url, init) => {
			const response = await issuer.fetcher(url, init);
			if (!url.endsWith('/token')) return response;
			const body = (await response.json()) as Record<string, string>;
			return Response.json({
				...body,
				access_token: big,
				refresh_token: 'r'.repeat(300),
			});
		});
		const { target, challenge } = await startSignIn(oidc, issuer);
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
		const issuer = open();
		const oidc = viaFetch(issuer, async (url, init) => {
			const response = await issuer.fetcher(url, init);
			if (!url.endsWith('/token')) return response;
			const body = (await response.json()) as Record<string, string>;
			return Response.json({ ...body, access_token: 'a'.repeat(5000) });
		});
		const { target, challenge } = await startSignIn(oidc, issuer);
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
	test('refreshFlightMs is a finite number of milliseconds from 0 to 2147483647', () => {
		const issuer = open();
		for (const bad of [
			-1,
			Number.NaN,
			Number.POSITIVE_INFINITY,
			2_147_483_648,
		]) {
			expect(() => relyingParty(issuer, { refreshFlightMs: bad })).toThrow(
				'oidcClient(): refreshFlightMs must be a finite number of milliseconds, from 0 to 2147483647.',
			);
		}
		for (const good of [0, 2_147_483_647]) {
			expect(() =>
				relyingParty(issuer, { refreshFlightMs: good }),
			).not.toThrow();
		}
	});

	test('discovery endpoints must be https (loopback excepted)', async () => {
		const issuer = open();
		const plain = viaFetch(issuer, async (url, init) => {
			const response = await issuer.fetcher(url, init);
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
		expect(() => relyingParty(open(), { secret: 'short' })).toThrow(
			/at least 32/,
		);
	});
});
