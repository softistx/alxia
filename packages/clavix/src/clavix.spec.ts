import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { issuerServer, signWith, type TestKey, testKey } from '../test/issuer';
import { clavix } from './clavix';

const AUD = 'https://api.test';
const now = Math.floor(Date.now() / 1000);

/** A stub OIDC server: tenants under `/<tenant>`, each with discovery and a JWKS of its own. */
const hits: string[] = [];
const tenantKeys = new Map<string, object[]>();
let key: TestKey;
let rotated: TestKey;
let other: TestKey;
const { server, issuerOf } = issuerServer(tenantKeys, (path) =>
	hits.push(path),
);
afterAll(() => void server.stop(true));

beforeAll(async () => {
	key = await testKey('k1');
	rotated = await testKey('k2');
	other = await testKey('k-other');
	tenantKeys.set('acme', [key.jwk]);
	tenantKeys.set('globex', [other.jwk]);
});

const claims = (tenant: string, extra: Record<string, unknown> = {}) => ({
	iss: issuerOf(tenant),
	aud: AUD,
	exp: now + 600,
	iat: now,
	sub: 'ada',
	client_id: 'web',
	jti: crypto.randomUUID(),
	scope: 'read',
	...extra,
});
const at = { typ: 'at+jwt' };
const verifier = (extra: Record<string, unknown> = {}) =>
	clavix({
		issuers: { [issuerOf('acme')]: 'acme', [issuerOf('globex')]: 'globex' },
		audience: AUD,
		...extra,
	});

describe('clavix', () => {
	test('needs a domain or issuers, and an audience', () => {
		expect(() => clavix({ audience: AUD })).toThrow(TypeError);
		// an empty allow-list allows nothing
		expect(() => clavix({ issuers: [], audience: AUD })).toThrow(
			'give domain, issuers, or both',
		);
		expect(() => clavix({ issuers: {}, audience: AUD })).toThrow(
			'give domain, issuers, or both',
		);
		expect(() =>
			clavix({ issuers: [], domain: 'clavix.example', audience: AUD }),
		).not.toThrow();
		expect(() => clavix({ domain: 'clavix.example' } as never)).toThrow(
			TypeError,
		);
		expect(() =>
			clavix({ domain: 'clavix.example', audience: AUD, maxIssuers: 0 }),
		).toThrow(TypeError);
	});

	test("verifies the tokens of each allowed issuer with that issuer's keys", async () => {
		const v = verifier();
		const a = await v.verify(await signWith(key, claims('acme'), at));
		expect(a.ok).toBe(true);
		const g = await v.verify(await signWith(other, claims('globex'), at));
		expect(g.ok).toBe(true);
		// acme's key does not verify a token claiming globex
		const crossed = await v.verify(await signWith(key, claims('globex'), at));
		expect(crossed).toEqual({ ok: false, reason: 'key' });
	});

	test('a foreign or look-alike issuer is refused as issuer with no request', async () => {
		const v = clavix({
			domain: 'clavix.example',
			issuers: [issuerOf('acme')],
			audience: AUD,
		});
		hits.length = 0;
		for (const iss of [
			'https://evil.test',
			'https://acme.clavix.example.evil.test',
			'https://a.b.clavix.example',
			'https://acme.clavix.example/',
			'https://xn--acme-9ua.clavix.example',
			'http://acme.clavix.example',
			issuerOf('globex'),
		]) {
			const token = await signWith(key, claims('acme', { iss }), at);
			expect(await v.verify(token)).toEqual({ ok: false, reason: 'issuer' });
		}
		expect(hits).toEqual([]);
	});

	test('a token with no readable iss is malformed, with no request', async () => {
		const v = verifier();
		hits.length = 0;
		const noIss = await signWith(
			key,
			{ ...claims('acme'), iss: undefined },
			at,
		);
		expect(await v.verify(noIss)).toEqual({ ok: false, reason: 'malformed' });
		const numeric = await signWith(key, claims('acme', { iss: 5 }), at);
		expect(await v.verify(numeric)).toEqual({ ok: false, reason: 'malformed' });
		for (const junk of ['', 'a.b', 'a.!!.c', 'a.bm90anNvbg.c']) {
			expect(await v.verify(junk)).toEqual({ ok: false, reason: 'malformed' });
		}
		expect(hits).toEqual([]);
	});

	test('a wrong audience is audience', async () => {
		const token = await signWith(key, claims('acme', { aud: 'other' }), at);
		expect(await verifier().verify(token)).toEqual({
			ok: false,
			reason: 'audience',
		});
	});

	test('an id token (typ JWT) and a token with another typ are type', async () => {
		const v = verifier();
		for (const typ of ['JWT', 'rules+jws', 'application/jose']) {
			const token = await signWith(key, claims('acme'), { typ });
			expect(await v.verify(token)).toEqual({ ok: false, reason: 'type' });
		}
	});

	test('a rotated key (new kid) passes without a restart', async () => {
		const v = verifier();
		expect((await v.verify(await signWith(key, claims('acme'), at))).ok).toBe(
			true,
		);
		const token = await signWith(rotated, claims('acme'), at);
		expect(await v.verify(token)).toEqual({ ok: false, reason: 'key' });
		tenantKeys.set('acme', [key.jwk, rotated.jwk]);
		// the refetch limit only spaces fetches; 0 lets the unknown kid refetch now
		const fresh = verifier({ refetchMs: 0 });
		expect(
			(await fresh.verify(await signWith(key, claims('acme'), at))).ok,
		).toBe(true);
		expect((await fresh.verify(token)).ok).toBe(true);
		tenantKeys.set('acme', [key.jwk]);
	});

	test('the least recently used issuer is dropped past maxIssuers', async () => {
		const v = verifier({ maxIssuers: 1 });
		const a = await signWith(key, claims('acme'), at);
		const g = await signWith(other, claims('globex'), at);
		const discovery = (tenant: string) =>
			hits.filter((p) => p === `/${tenant}/.well-known/openid-configuration`)
				.length;
		hits.length = 0;
		await v.verify(a);
		await v.verify(a);
		expect(discovery('acme')).toBe(1);
		await v.verify(g); // evicts acme
		await v.verify(a); // acme starts again
		expect(discovery('acme')).toBe(2);
		expect(discovery('globex')).toBe(1);
	});

	test('a recently used issuer outlives an idle one', async () => {
		const v = clavix({
			issuers: [issuerOf('acme'), issuerOf('globex')],
			audience: AUD,
			maxIssuers: 2,
		});
		const a = await signWith(key, claims('acme'), at);
		const g = await signWith(other, claims('globex'), at);
		hits.length = 0;
		await v.verify(a);
		await v.verify(g);
		await v.verify(a); // acme is now the most recent
		expect(hits.filter((p) => p.endsWith('openid-configuration'))).toHaveLength(
			2,
		);
	});

	test('a pattern issuer is fetched through discovery once allowed', async () => {
		const real = globalThis.fetch;
		const asked: string[] = [];
		globalThis.fetch = (async (
			input: RequestInfo | URL,
			init?: RequestInit,
		) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			asked.push(url.href);
			if (url.origin !== 'https://acme.clavix.test') return real(input, init);
			const stub = `${issuerOf('acme')}${url.pathname}`;
			const response = await real(stub, init);
			const body = (await response.json()) as Record<string, unknown>;
			return Response.json(
				'issuer' in body
					? {
							issuer: 'https://acme.clavix.test',
							jwks_uri: 'https://acme.clavix.test/jwks.json',
						}
					: body,
			);
		}) as typeof fetch;
		try {
			const v = clavix({ domain: 'clavix.test', audience: AUD });
			const token = await signWith(
				key,
				claims('acme', { iss: 'https://acme.clavix.test' }),
				at,
			);
			expect((await v.verify(token)).ok).toBe(true);
			expect(asked[0]).toBe(
				'https://acme.clavix.test/.well-known/openid-configuration',
			);
			const evil = await signWith(
				key,
				claims('acme', { iss: 'https://acme.clavix.test.evil.test' }),
				at,
			);
			asked.length = 0;
			expect(await v.verify(evil)).toEqual({ ok: false, reason: 'issuer' });
			expect(asked).toEqual([]);
		} finally {
			globalThis.fetch = real;
		}
	});

	test('tenantOf gives the slug, the mapped tenant, or nothing', () => {
		const v = clavix({
			domain: 'Clavix.Example',
			issuers: { 'https://id.acme.test': 'acme' },
			audience: AUD,
		});
		expect(v.tenantOf('https://globex.clavix.example')).toBe('globex');
		expect(v.tenantOf('https://id.acme.test')).toBe('acme');
		expect(v.tenantOf('https://evil.test')).toBeUndefined();
		expect(v.tenantOf('https://a.b.clavix.example')).toBeUndefined();
	});

	test('two concurrent verifications of a new issuer make one discovery request', async () => {
		const v = verifier();
		const a = await signWith(key, claims('acme'), at);
		hits.length = 0;
		const results = await Promise.all([v.verify(a), v.verify(a)]);
		expect(results.map((r) => r.ok)).toEqual([true, true]);
		expect(
			hits.filter((p) => p === '/acme/.well-known/openid-configuration'),
		).toHaveLength(1);
	});

	test('forged-issuer churn cannot evict a warm or a verified issuer', async () => {
		const real = globalThis.fetch;
		const asked: string[] = [];
		const stubbed: Record<string, string> = {
			'https://warm.clavix.test': 'acme',
			'https://good.clavix.test': 'globex',
		};
		globalThis.fetch = (async (
			input: RequestInfo | URL,
			init?: RequestInit,
		) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const tenant = stubbed[url.origin];
			if (url.origin.endsWith('.clavix.test')) {
				if (url.pathname.endsWith('openid-configuration'))
					asked.push(url.origin);
			}
			if (tenant === undefined) {
				return url.origin.endsWith('.clavix.test')
					? new Response('no', { status: 404 })
					: real(input, init);
			}
			const body = (await (
				await real(`${issuerOf(tenant)}${url.pathname}`, init)
			).json()) as Record<string, unknown>;
			return Response.json(
				'issuer' in body
					? { issuer: url.origin, jwks_uri: `${url.origin}/jwks.json` }
					: body,
			);
		}) as typeof fetch;
		const discoveries = (origin: string) =>
			asked.filter((o) => o === origin).length;
		try {
			const v = clavix({
				domain: 'clavix.test',
				audience: AUD,
				warm: ['https://warm.clavix.test'],
				maxIssuers: 2,
				probation: 4,
				refetchMs: 0,
			});
			expect(await v.ready()).toBe(true);
			const good = await signWith(
				other,
				claims('globex', { iss: 'https://good.clavix.test' }),
				at,
			);
			expect((await v.verify(good)).ok).toBe(true); // promoted
			for (let i = 0; i < 50; i++) {
				const forged = await signWith(
					key,
					claims('acme', { iss: `https://forged-${i}.clavix.test` }),
					at,
				);
				expect((await v.verify(forged)).ok).toBe(false);
			}
			expect(await v.ready()).toBe(true);
			expect(discoveries('https://warm.clavix.test')).toBe(1);
			expect((await v.verify(good)).ok).toBe(true);
			expect(discoveries('https://good.clavix.test')).toBe(1);
		} finally {
			globalThis.fetch = real;
		}
	});

	test('an issuer that never verified is not promoted, and probation is bounded', async () => {
		const v = verifier({ maxIssuers: 1, probation: 1 });
		const bad = await signWith(key, claims('globex'), at); // wrong key: key
		hits.length = 0;
		await v.verify(bad);
		await v.verify(bad);
		const count = () =>
			hits.filter((p) => p === '/globex/.well-known/openid-configuration')
				.length;
		expect(count()).toBe(1); // still on probation, keys cached
		await v.verify(await signWith(key, claims('acme'), at)); // pushes globex out
		await v.verify(bad);
		expect(count()).toBe(2);
	});
});
