import { describe, expect, test } from 'bun:test';
import {
	APP,
	cookiesOf as cookieHeader,
	ISSUER,
} from '../../test/oidc/fake-issuer';
import {
	callbackRequest,
	open,
	relyingParty,
	signedIn,
	startSignIn,
	viaFetch,
} from '../../test/oidc/relying-party';
import type { OidcError } from './errors';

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
