import { describe, expect, test } from 'bun:test';
import { dpopFetch } from './dpop-fetch';
import { API, APP, fakeIssuer, signedIn } from './fake-issuer';

const page = `${API}/orders?page=2#top`;

async function session(options = {}) {
	const issuer = fakeIssuer({ dpop: true, ...options });
	const { oidc, cookie } = await signedIn(issuer);
	const request = () => new Request(`${APP}/`, { headers: { cookie } });
	return { issuer, oidc, request };
}

describe('dpopFetch', () => {
	test('signs a call with Authorization: DPoP and a proof for the method, the URL without its query and the token', async () => {
		const { issuer, oidc, request } = await session();
		const user = await oidc.requireOidcUser(request());
		const response = await dpopFetch(user)(page, {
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
		const api = dpopFetch(await oidc.requireOidcUser(request()));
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
		const response = await dpopFetch(await oidc.requireOidcUser(request()))(
			`${API}/orders`,
		);
		expect(response.status).toBe(401);
		expect(issuer.state.resource).toHaveLength(2);
		expect(issuer.state.resource[1]?.claims?.['nonce']).toBe('n-1');
	});

	test('a getter is read for each call, so an ended token is refreshed', async () => {
		const { issuer, oidc, request } = await session();
		const seen: string[] = [];
		const api = dpopFetch(() => oidc.requireOidcUser(request()), {
			onUser: (user) => seen.push(user.accessToken),
		});
		await api(`${API}/a`);
		issuer.state.clock += 400_000;
		await api(`${API}/b`);
		expect(issuer.state.tokenGrants).toEqual([
			'authorization_code',
			'refresh_token',
		]);
		expect(seen).toEqual(['access-1', 'access-2']);
		expect(issuer.state.resource[1]?.authorization).toBe('DPoP access-2');
	});

	test('a bearer session sends Authorization: Bearer', async () => {
		const issuer = fakeIssuer();
		const { oidc, cookie } = await signedIn(issuer);
		const user = await oidc.requireOidcUser(
			new Request(`${APP}/`, { headers: { cookie } }),
		);
		expect(user.dpop).toBeNull();
		const original = globalThis.fetch;
		const seen: Headers[] = [];
		globalThis.fetch = (async (_url: string, init?: RequestInit) => {
			seen.push(new Headers(init?.headers));
			return new Response('ok');
		}) as unknown as typeof fetch;
		try {
			await dpopFetch(user)(`${API}/orders`);
		} finally {
			globalThis.fetch = original;
		}
		expect(seen[0]?.get('authorization')).toBe(`Bearer ${user.accessToken}`);
		expect(seen[0]?.get('dpop')).toBeNull();
	});
});
