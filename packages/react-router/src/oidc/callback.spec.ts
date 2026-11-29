import { describe, expect, test } from 'bun:test';
import { APP, cookiesOf as cookieHeader } from '../../test/oidc/fake-issuer';
import {
	callbackRequest,
	open,
	relyingParty,
	signedIn,
	startSignIn,
	thrown,
} from '../../test/oidc/relying-party';
import { OidcError } from './errors';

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
});
