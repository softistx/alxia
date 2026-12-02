import { afterAll, describe, expect, expectTypeOf, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { issuerServer, signWith, testKey } from '../test/issuer';
import { clavix } from './clavix';
import { memoryDpopReplayStore } from './dpop';
import type { ClavixPrincipal } from './principal';
import { requireScope } from './scope';

const AUD = 'https://api.test';
const now = Math.floor(Date.now() / 1000);
const key = await testKey('k1');
const tenantKeys = new Map<string, object[]>([['acme', [key.jwk]]]);
const { server, issuerOf } = issuerServer(tenantKeys);
afterAll(() => void server.stop(true));

const auth = clavix({
	issuers: { [issuerOf('acme')]: 'acme' },
	audience: AUD,
});
const claims = (extra: Record<string, unknown> = {}) => ({
	iss: issuerOf('acme'),
	aud: AUD,
	exp: now + 600,
	iat: now,
	sub: 'ada',
	client_id: 'web',
	jti: crypto.randomUUID(),
	...extra,
});
const bearerOf = async (extra: Record<string, unknown> = {}) =>
	`Bearer ${await signWith(key, claims(extra))}`;

const app = alxia()
	.use(auth.bearer())
	.get('/me', ({ user, reply }) => {
		expectTypeOf(user).toEqualTypeOf<ClavixPrincipal>();
		return reply(200, user);
	})
	.get('/invoices', requireScope('invoices:read'), ({ reply }) =>
		reply(200, { ok: true }),
	)
	.get('/admin', requireScope('a:read', 'a:write'), ({ reply }) =>
		reply(200, { ok: true }),
	);

const get = (path: string, authorization?: string) =>
	app.request(path, {
		headers: authorization === undefined ? {} : { authorization },
	});

describe('clavix().bearer()', () => {
	test('maps the claims to a principal', async () => {
		const response = await get(
			'/me',
			await bearerOf({
				scope: 'invoices:read  profile',
				roles: ['admin'],
				permissions: ['p1'],
				cnf: { 'x5t#S256': 'abc' },
			}),
		);
		expect(response.status).toBe(200);
		const principal = (await response.json()) as ClavixPrincipal;
		expect(principal).toMatchObject({
			subject: 'ada',
			tenant: 'acme',
			issuer: issuerOf('acme'),
			clientId: 'web',
			scopes: ['invoices:read', 'profile'],
			roles: ['admin'],
		});
		expect(principal.claims.permissions).toEqual(['p1']);
		expect(principal.claims.cnf).toEqual({ 'x5t#S256': 'abc' });
	});

	test('scopes and roles are empty arrays when absent', async () => {
		const principal = (await (
			await get('/me', await bearerOf())
		).json()) as ClavixPrincipal;
		expect(principal.scopes).toEqual([]);
		expect(principal.roles).toEqual([]);
	});

	test('a token without client_id, or with malformed roles, is 401 malformed (the RFC 9068 profile refuses it first)', async () => {
		for (const extra of [{ client_id: undefined }, { roles: 'admin' }]) {
			const response = await get('/me', await bearerOf(extra));
			expect(response.status).toBe(401);
			expect(((await response.json()) as { reason: string }).reason).toBe(
				'malformed',
			);
		}
	});

	test('503 keys_unavailable, not 401, when the issuer keys cannot be fetched; an expired token stays 401', async () => {
		const down = alxia()
			.use(
				clavix({
					issuers: { [issuerOf('ghost')]: 'ghost' },
					audience: AUD,
				}).bearer(),
			)
			.get('/me', ({ reply }) => reply(200, { ok: true }));
		const token = await signWith(key, claims({ iss: issuerOf('ghost') }));
		const response = await down.request('/me', {
			headers: { authorization: `Bearer ${token}` },
		});
		expect(response.status).toBe(503);
		expect(response.headers.get('www-authenticate')).toBeNull();
		expect(await response.json()).toEqual({
			error: 'unavailable',
			reason: 'keys_unavailable',
		});
		const expired = await get('/me', await bearerOf({ exp: now - 600 }));
		expect(expired.status).toBe(401);
	});

	test('a DPoP-scheme token whose issuer keys are unavailable is 503, with no DPoP-Nonce and no challenge', async () => {
		const down = alxia()
			.use(
				clavix({
					issuers: { [issuerOf('ghost')]: 'ghost' },
					audience: AUD,
					dpop: { origin: AUD, replay: memoryDpopReplayStore() },
				}).bearer(),
			)
			.get('/me', ({ reply }) => reply(200, { ok: true }));
		const token = await signWith(key, claims({ iss: issuerOf('ghost') }));
		const response = await down.request('/me', {
			headers: { authorization: `DPoP ${token}` },
		});
		expect(response.status).toBe(503);
		expect(response.headers.get('dpop-nonce')).toBeNull();
		expect(response.headers.get('www-authenticate')).toBeNull();
	});

	test('401 with the challenge: missing, and a refused issuer', async () => {
		const missing = await get('/me');
		expect(missing.status).toBe(401);
		expect(missing.headers.get('www-authenticate')).toBe('Bearer');
		expect(await missing.json()).toEqual({
			error: 'unauthorized',
			reason: 'missing',
		});
		const foreign = await get(
			'/me',
			await bearerOf({ iss: 'https://evil.test' }),
		);
		expect(foreign.status).toBe(401);
		expect(((await foreign.json()) as { reason: string }).reason).toBe(
			'issuer',
		);
	});

	test('401 as a problem under errors: problem', async () => {
		const problem = alxia({ errors: 'problem' })
			.use(auth.bearer())
			.get('/me', ({ reply }) => reply(200, {}));
		const response = await problem.request('/me');
		expect(response.status).toBe(401);
		expect(response.headers.get('content-type')).toContain(
			'application/problem+json',
		);
		expect(response.headers.get('www-authenticate')).toBe('Bearer');
		expect(await response.json()).toMatchObject({
			status: 401,
			reason: 'missing',
		});
	});

	test('cookie mode reads the token from the cookie, the header first', async () => {
		const cookied = alxia()
			.use(auth.bearer({ cookie: 'session' }))
			.get('/me', ({ user, reply }) => reply(200, { sub: user.subject }));
		const token = await signWith(key, claims());
		const viaCookie = await cookied.request('/me', {
			headers: { cookie: `session=${token}` },
		});
		expect(viaCookie.status).toBe(200);
		expect(await viaCookie.json()).toEqual({ sub: 'ada' });
		expect((await cookied.request('/me')).status).toBe(401);
		// without the option the cookie is ignored
		const ignored = await app.request('/me', {
			headers: { cookie: `session=${token}` },
		});
		expect(ignored.status).toBe(401);
	});
});

describe('requireScope()', () => {
	test('passes with every required scope', async () => {
		const one = await get(
			'/invoices',
			await bearerOf({ scope: 'invoices:read' }),
		);
		expect(one.status).toBe(200);
		const both = await get(
			'/admin',
			await bearerOf({ scope: 'a:write a:read' }),
		);
		expect(both.status).toBe(200);
	});

	test('403 insufficient_scope with the RFC 6750 challenge', async () => {
		const response = await get(
			'/invoices',
			await bearerOf({ scope: 'profile' }),
		);
		expect(response.status).toBe(403);
		expect(response.headers.get('www-authenticate')).toBe(
			'Bearer error="insufficient_scope", scope="invoices:read"',
		);
		expect(await response.json()).toEqual({
			error: 'forbidden',
			reason: 'insufficient_scope',
			scope: 'invoices:read',
		});
	});

	test('missing any one of several scopes is 403 naming all of them', async () => {
		const response = await get('/admin', await bearerOf({ scope: 'a:read' }));
		expect(response.status).toBe(403);
		expect(response.headers.get('www-authenticate')).toBe(
			'Bearer error="insufficient_scope", scope="a:read a:write"',
		);
	});

	test('403 as a problem under errors: problem', async () => {
		const problem = alxia({ errors: 'problem' })
			.use(auth.bearer())
			.get('/x', requireScope('x'), ({ reply }) => reply(200, {}));
		const response = await problem.request('/x', {
			headers: { authorization: await bearerOf() },
		});
		expect(response.status).toBe(403);
		expect(response.headers.get('content-type')).toContain(
			'application/problem+json',
		);
		expect(response.headers.get('www-authenticate')).toBe(
			'Bearer error="insufficient_scope", scope="x"',
		);
		expect(await response.json()).toMatchObject({
			status: 403,
			reason: 'insufficient_scope',
			scope: 'x',
		});
	});

	test('refuses no scope, or a scope that would break the header', () => {
		expect(() => requireScope()).toThrow(TypeError);
		expect(() => requireScope('a b')).toThrow(TypeError);
		expect(() => requireScope('a"b')).toThrow(TypeError);
		expect(() => requireScope('é')).toThrow(TypeError);
	});

	test('a valid token from a listed issuer with no tenant is 401 claims, on iss', async () => {
		const untenanted = clavix({ issuers: [issuerOf('acme')], audience: AUD });
		const guarded = alxia()
			.use(untenanted.bearer())
			.get('/me', ({ reply }) => reply(200, { ok: true }));
		const response = await guarded.request('/me', {
			headers: { authorization: await bearerOf() },
		});
		expect(response.status).toBe(401);
		const body = (await response.json()) as {
			reason?: string;
			issues?: { path: unknown[] }[];
		};
		expect(body.reason).toBe('claims');
		expect(body.issues?.[0]?.path).toEqual(['iss']);
	});
});
