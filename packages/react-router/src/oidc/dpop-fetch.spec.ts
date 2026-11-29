import { describe, expect, test } from 'bun:test';
import { API, APP, fakeIssuer, signedIn } from '../../test/oidc/fake-issuer';
import { dpopFetch } from './dpop-fetch';

const page = `${API}/orders?page=2#top`;

async function session(options = {}, client = {}) {
	const issuer = fakeIssuer({ dpop: true, ...options });
	const { oidc, cookie } = await signedIn(issuer, client);
	const request = () => new Request(`${APP}/`, { headers: { cookie } });
	return { issuer, oidc, request };
}

describe('dpopFetch', () => {
	test('signs a call with Authorization: DPoP and a proof for the method, the URL without its query and the token', async () => {
		const { issuer, oidc, request } = await session();
		const user = await oidc.requireOidcUser(request());
		const response = await dpopFetch(oidc, user)(page, {
			method: 'post',
			body: '{}',
		});
		expect(response.status).toBe(200);
		const [call] = issuer.state.resource;
		expect(call?.authorization).toBe(`DPoP ${user.accessToken}`);
		expect(call?.claims?.['htm']).toBe('POST');
		expect(call?.claims?.['htu']).toBe(`${API}/orders`);
		const digest = await crypto.subtle.digest(
			'SHA-256',
			new TextEncoder().encode(user.accessToken),
		);
		expect(call?.claims?.['ath']).toBe(
			Buffer.from(digest).toString('base64url'),
		);
		expect(typeof call?.claims?.['jti']).toBe('string');
	});

	test('retries once with the nonce the API sends, and remembers it', async () => {
		const { issuer, oidc, request } = await session({ resourceNonce: 'n-1' });
		const api = dpopFetch(oidc, await oidc.requireOidcUser(request()));
		expect((await api(`${API}/orders`)).status).toBe(200);
		expect(issuer.state.resource.map((c) => c.claims?.['nonce'])).toEqual([
			undefined,
			'n-1',
		]);
		await api(`${API}/orders`);
		expect(issuer.state.resource).toHaveLength(3);
		expect(issuer.state.resource[2]?.claims?.['nonce']).toBe('n-1');
	});

	test('gives up after one retry: a second nonce refusal is the answer', async () => {
		const { issuer, oidc, request } = await session({ neverSatisfied: true });
		const response = await dpopFetch(
			oidc,
			await oidc.requireOidcUser(request()),
		)(`${API}/orders`);
		expect(response.status).toBe(401);
		expect(issuer.state.resource).toHaveLength(2);
		expect(issuer.state.resource[1]?.claims?.['nonce']).toBe('n-1');
	});

	test('refreshes from the last user, never the request cookie: a rotating issuer refuses a reused refresh token', async () => {
		const { issuer, oidc, request } = await session(
			{ refuseReusedRefresh: true },
			{ refreshFlightMs: 0 },
		);
		const seen: string[] = [];
		const api = dpopFetch(oidc, await oidc.requireOidcUser(request()), {
			onUser: (user) => seen.push(user.accessToken),
		});
		await api(`${API}/a`);
		// The flight window is 0 here, so the cookie's spent token would reach the issuer.
		issuer.state.clock += 400_000;
		expect((await api(`${API}/b`)).status).toBe(200);
		await Bun.sleep(5);
		issuer.state.clock += 400_000;
		expect((await api(`${API}/c`)).status).toBe(200);
		expect(issuer.state.tokenGrants).toEqual([
			'authorization_code',
			'refresh_token',
			'refresh_token',
		]);
		expect(seen).toEqual(['access-2', 'access-3']);
		expect(issuer.state.resource.map((c) => c.authorization)).toEqual([
			'DPoP access-1',
			'DPoP access-2',
			'DPoP access-3',
		]);
	});

	test('two parallel calls past expiry make one refresh on a rotating issuer', async () => {
		const { issuer, oidc, request } = await session({
			refuseReusedRefresh: true,
		});
		const users: string[] = [];
		const api = dpopFetch(oidc, await oidc.requireOidcUser(request()), {
			onUser: (user) => users.push(user.accessToken),
		});
		issuer.state.clock += 400_000;
		const [a, b] = await Promise.all([api(`${API}/a`), api(`${API}/b`)]);
		expect([a.status, b.status]).toEqual([200, 200]);
		expect(users).toEqual(['access-2']);
		expect(
			issuer.state.tokenGrants.filter((grant) => grant === 'refresh_token'),
		).toHaveLength(1);
	});

	test('does not refresh while the access token is good, and onUser carries the Set-Cookie of a refresh', async () => {
		const { issuer, oidc, request } = await session();
		const users: Headers[] = [];
		const api = dpopFetch(oidc, await oidc.requireOidcUser(request()), {
			onUser: (user) => users.push(user.headers),
		});
		await api(`${API}/a`);
		await api(`${API}/b`);
		expect(issuer.state.tokenGrants).toEqual(['authorization_code']);
		expect(users).toHaveLength(0);
		issuer.state.clock += 400_000;
		await api(`${API}/c`);
		expect(users).toHaveLength(1);
		expect(users[0]?.getSetCookie().join(';')).toContain('app_oidc=');
	});

	test('a bearer session sends Authorization: Bearer through the client fetch', async () => {
		const issuer = fakeIssuer();
		const { oidc, cookie } = await signedIn(issuer);
		const user = await oidc.requireOidcUser(
			new Request(`${APP}/`, { headers: { cookie } }),
		);
		expect(user.dpop).toBeNull();
		await dpopFetch(oidc, user)(`${API}/orders`);
		const [call] = issuer.state.resource;
		expect(call?.authorization).toBe(`Bearer ${user.accessToken}`);
		expect(call?.headers['dpop']).toBeUndefined();
	});
});

describe('dpopFetch onUser', () => {
	test('reports a refresh that changes only the expiry', async () => {
		const issuer = fakeIssuer();
		const { oidc, cookie } = await signedIn(issuer);
		const user = await oidc.requireOidcUser(
			new Request(`${APP}/`, { headers: { cookie } }),
		);
		const seen: number[] = [];
		const refresher = {
			refresh: async (last: typeof user) => ({
				...last,
				expiresAt: last.expiresAt + 1,
			}),
		};
		const api = dpopFetch(refresher, user, {
			onUser: (next) => seen.push(next.expiresAt),
		});
		await api(`${API}/a`);
		expect(seen).toEqual([user.expiresAt + 1]);
	});
});

describe('oidc.refresh', () => {
	test('a forced refresh inside the flight window shares its tokens', async () => {
		const { issuer, oidc, request } = await session({
			refuseReusedRefresh: true,
		});
		const user = await oidc.requireOidcUser(request());
		const a = await oidc.refresh(user, { force: true });
		const b = await oidc.refresh(user, { force: true });
		expect(b.accessToken).toBe(a.accessToken);
		expect(issuer.state.tokenGrants).toEqual([
			'authorization_code',
			'refresh_token',
		]);
	});

	test('with refreshFlightMs 0, refreshing the same user after the timer is a new grant', async () => {
		const { issuer, oidc, request } = await session({}, { refreshFlightMs: 0 });
		const user = await oidc.requireOidcUser(request());
		const a = await oidc.refresh(user, { force: true });
		await Bun.sleep(5);
		const b = await oidc.refresh(user, { force: true });
		expect(b.accessToken).not.toBe(a.accessToken);
		expect(issuer.state.tokenGrants).toEqual([
			'authorization_code',
			'refresh_token',
			'refresh_token',
		]);
	});

	test('gives the same user while the access token is good, a new one when forced or due', async () => {
		const { issuer, oidc, request } = await session();
		const user = await oidc.requireOidcUser(request());
		expect(await oidc.refresh(user)).toBe(user);
		const forced = await oidc.refresh(user, { force: true });
		expect(forced.accessToken).toBe('access-2');
		expect(forced.headers.getSetCookie().join(';')).toContain('app_oidc=');
		issuer.state.clock += 400_000;
		expect((await oidc.refresh(forced)).accessToken).toBe('access-3');
	});

	test('refuses a user it did not return, and throws refresh-failed once the token ended', async () => {
		const { issuer, oidc, request } = await session();
		const user = await oidc.requireOidcUser(request());
		await expect(oidc.refresh({ ...user })).rejects.toBeInstanceOf(TypeError);
		issuer.state.refreshFails = true;
		expect(await oidc.refresh(user, { force: true })).toBe(user);
		issuer.state.clock += 400_000;
		await expect(oidc.refresh(user)).rejects.toMatchObject({
			code: 'refresh-failed',
		});
	});
});
