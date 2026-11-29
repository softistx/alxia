import { describe, expect, test } from 'bun:test';
import { generateKeyPair, SignJWT } from 'jose';
import { APP, ISSUER } from '../../test/oidc/fake-issuer';
import {
	callbackRequest,
	open,
	relyingParty,
	startSignIn,
	thrown,
	viaFetch,
} from '../../test/oidc/relying-party';
import type { OidcError } from './errors';

describe('oidc callback id token checks', () => {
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
