import { describe, expect, test } from 'bun:test';
import { APP, cookiesOf as cookieHeader } from '../../test/oidc/fake-issuer';
import {
	open,
	relyingParty,
	signedIn,
	thrown,
} from '../../test/oidc/relying-party';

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

describe('a prefetch, whose Set-Cookie the browser may drop', () => {
	const prefetch = (cookie: string) =>
		new Request(`${APP}/`, {
			headers: { cookie, 'sec-purpose': 'prefetch' },
		});
	const refreshes = (calls: readonly { grant: string | undefined }[]) =>
		calls.filter((call) => call.grant === 'refresh_token');

	test('never refreshes a token that is due, even when forced', async () => {
		const { issuer, oidc, cookie } = await signedIn({ expiresIn: 120 });
		issuer.state.clock += 90_000;
		const user = await oidc.requireOidcUser(prefetch(cookie));
		expect(user.accessToken).toBe('access-1');
		expect(user.headers.getSetCookie()).toEqual([]);
		expect(await oidc.refresh(user, { force: true })).toBe(user);
		expect(refreshes(issuer.state.tokenCalls)).toHaveLength(0);
	});

	test('fails on an ended token and keeps the cookie, which the click refreshes', async () => {
		const { issuer, oidc, cookie } = await signedIn({ expiresIn: 120 });
		issuer.state.clock += 200_000;
		expect(await thrown(oidc.requireOidcUser(prefetch(cookie)))).toMatchObject({
			name: 'OidcError',
			transient: true,
		});
		expect(await oidc.oidcUser(prefetch(cookie))).toBeNull();
		expect(refreshes(issuer.state.tokenCalls)).toHaveLength(0);
		await oidc.requireOidcUser(new Request(`${APP}/`, { headers: { cookie } }));
		expect(refreshes(issuer.state.tokenCalls)).toHaveLength(1);
	});

	const legacy = (path: string, cookie: string) =>
		new Request(`${APP}${path}`, {
			headers: { cookie, purpose: 'prefetch' },
		});

	test('a .data request with the legacy Purpose is one too', async () => {
		const { issuer, oidc, cookie } = await signedIn({ expiresIn: 120 });
		issuer.state.clock += 200_000;
		const ahead = legacy('/orders.data', cookie);
		expect(await thrown(oidc.requireOidcUser(ahead))).toMatchObject({
			name: 'OidcError',
			transient: true,
		});
		expect(await oidc.oidcUser(ahead)).toBeNull();
		expect(refreshes(issuer.state.tokenCalls)).toHaveLength(0);
	});

	// Safari shows the document it preloaded with `Purpose: prefetch`.
	test('a document with the legacy Purpose refreshes: requireOidcUser', async () => {
		const { issuer, oidc, cookie } = await signedIn({ expiresIn: 120 });
		issuer.state.clock += 200_000;
		const user = await oidc.requireOidcUser(legacy('/orders', cookie));
		expect(user.accessToken).toBe('access-2');
		expect(user.headers.getSetCookie()).not.toEqual([]);
		expect(refreshes(issuer.state.tokenCalls)).toHaveLength(1);
	});

	test('a document with the legacy Purpose refreshes: oidcUser', async () => {
		const { issuer, oidc, cookie } = await signedIn({ expiresIn: 120 });
		issuer.state.clock += 200_000;
		const user = await oidc.oidcUser(legacy('/orders', cookie));
		expect(user?.accessToken).toBe('access-2');
		expect(refreshes(issuer.state.tokenCalls)).toHaveLength(1);
	});
});
