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
