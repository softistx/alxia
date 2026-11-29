import { afterAll, describe, expect, test } from 'bun:test';
import {
	type Issuer,
	issuer,
	keyFor,
	signWith,
	testKey,
} from '../test/jwks-fixtures';
import { JWKS_ALGORITHMS } from './jwk';
import { createJwt } from './jwt';

const keys = await Promise.all(JWKS_ALGORITHMS.map((alg) => testKey(alg)));
const key = keyFor(keys, 'ES256');
const live: Issuer[] = [];
afterAll(() => {
	for (const one of live) one.stop();
});
const verifier = (profile?: 'rfc9068') => {
	const server = issuer(keys);
	live.push(server);
	return createJwt({
		jwks: server.jwksUrl,
		...(profile === undefined ? {} : { profile }),
	});
};

const now = Math.floor(Date.now() / 1000);
const claims = (): Record<string, unknown> => ({
	iss: 'https://idp.example.com',
	aud: 'my-api',
	exp: now + 600,
	iat: now,
	sub: 'ada',
	client_id: 'web',
	jti: 'abc',
	scope: 'read write',
	roles: ['admin'],
	permissions: ['users:read'],
	cnf: { jkt: 'thumb' },
});
const at = { typ: 'at+jwt' };

describe('createJwt with profile rfc9068', () => {
	test('a conforming token verifies and exposes scope, roles, permissions and cnf', async () => {
		const result = await verifier('rfc9068').verify(
			await signWith(key, claims(), at),
		);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		const { scope, roles, permissions, cnf } = result.claims;
		expect(scope).toBe('read write');
		expect(roles).toEqual(['admin']);
		expect(permissions).toEqual(['users:read']);
		expect(cnf).toEqual({ jkt: 'thumb' });
	});

	test.each([
		'at+jwt',
		'AT+JWT',
		'At+Jwt',
		'application/at+jwt',
		'Application/AT+JWT',
	])('accepts typ %s', async (typ) => {
		const result = await verifier('rfc9068').verify(
			await signWith(key, claims(), { typ }),
		);
		expect(result.ok).toBe(true);
	});

	test('an id token (typ JWT) is refused as type', async () => {
		const result = await verifier('rfc9068').verify(
			await signWith(key, claims(), { typ: 'JWT' }),
		);
		expect(result).toEqual({ ok: false, reason: 'type' });
	});

	test('a token without typ, or with a non-string typ, is refused as type', async () => {
		const jwt = verifier('rfc9068');
		for (const typ of [undefined, 1, null, 'at+jwt+x', '']) {
			const result = await jwt.verify(await signWith(key, claims(), { typ }));
			expect(result).toEqual({ ok: false, reason: 'type' });
		}
	});

	test.each(['iss', 'aud', 'exp', 'iat', 'sub', 'client_id', 'jti'])(
		'a token without %s is refused as malformed',
		async (name) => {
			const body = claims();
			delete body[name];
			const result = await verifier('rfc9068').verify(
				await signWith(key, body, at),
			);
			expect(result).toEqual({ ok: false, reason: 'malformed' });
		},
	);

	test('a required claim of the wrong type, or a wrong scope, roles, permissions or cnf, is refused as malformed', async () => {
		const jwt = verifier('rfc9068');
		for (const bad of [
			{ sub: 1 },
			{ exp: '1' },
			{ aud: [] },
			{ aud: [1] },
			{ scope: ['a'] },
			{ roles: 'admin' },
			{ permissions: [1] },
			{ cnf: 'x' },
			{ cnf: { jkt: 123 } },
			{ cnf: { jkt: '' } },
			{ cnf: { jkt: {} } },
			{ cnf: { jkt: null } },
		]) {
			const result = await jwt.verify(
				await signWith(key, { ...claims(), ...bad }, at),
			);
			expect(result).toEqual({ ok: false, reason: 'malformed' });
		}
	});

	test('an audience array is accepted, and the usual checks still apply', async () => {
		const server = issuer(keys);
		live.push(server);
		const jwt = createJwt({
			jwks: server.jwksUrl,
			profile: 'rfc9068',
			audience: 'my-api',
			issuer: 'https://idp.example.com',
		});
		expect(
			(
				await jwt.verify(
					await signWith(key, { ...claims(), aud: ['x', 'my-api'] }, at),
				)
			).ok,
		).toBe(true);
		expect(
			await jwt.verify(await signWith(key, { ...claims(), aud: 'other' }, at)),
		).toEqual({ ok: false, reason: 'audience' });
		expect(
			await jwt.verify(
				await signWith(key, { ...claims(), exp: now - 600 }, at),
			),
		).toEqual({ ok: false, reason: 'expired' });
	});

	test('a forged signature is a signature failure before the type is read', async () => {
		const jwt = verifier('rfc9068');
		const token = await signWith(key, claims(), { typ: 'JWT' });
		const forged = `${token.slice(0, token.lastIndexOf('.'))}.${token.slice(-88).split('').reverse().join('')}`;
		const result = await jwt.verify(forged);
		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.reason).not.toBe('type');
	});
});

test('an unknown profile throws', () => {
	expect(() =>
		createJwt({
			jwks: 'https://idp.example.com/jwks.json',
			profile: 'rfc0000' as 'rfc9068',
		}),
	).toThrow('unknown profile rfc0000');
});

test('profile belongs to the JWKS form alone', () => {
	expect(() =>
		// @ts-expect-error a secret verifier has no profile
		createJwt({ secret: 'x'.repeat(32), profile: 'rfc9068' }),
	).not.toThrow();
});

describe('createJwt with a JWKS and no profile', () => {
	test('typ and the profile claims are not looked at', async () => {
		const jwt = verifier();
		for (const header of [
			{ typ: 'JWT' },
			{ typ: undefined },
			{ typ: 'at+jwt' },
		]) {
			const result = await jwt.verify(
				await signWith(key, { sub: 'ada' }, header),
			);
			expect(result.ok && result.claims).toEqual({ sub: 'ada' });
		}
	});
});
