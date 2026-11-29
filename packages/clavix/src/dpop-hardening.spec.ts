import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import type { Verifier } from '@softistx/alxia-jwt';
import { dpopClient } from '../test/dpop';
import {
	AUD,
	build,
	call,
	client,
	issuerOf,
	key,
	now,
	ORIGIN,
	refused,
	tokenFor,
} from '../test/dpop-harness';
import { signWith } from '../test/issuer';
import { clavix } from './clavix';
import {
	type DpopNonce,
	type DpopReplayStore,
	hmacDpopNonce,
	jwkThumbprint,
	memoryDpopReplayStore,
} from './dpop';
import { sameUrl } from './dpop/htu';
import { resolveDpop } from './dpop/options';
import { guard } from './guard';

const proofFor = async (
	over: {
		url?: string;
		claims?: Record<string, unknown>;
		header?: Record<string, unknown>;
	},
	token?: string,
) => {
	const access = token ?? (await tokenFor());
	return {
		token: access,
		proof: await client.proof({
			url: over.url ?? `${ORIGIN}/me`,
			token: access,
			...(over.claims === undefined ? {} : { claims: over.claims }),
			...(over.header === undefined ? {} : { header: over.header }),
		}),
	};
};

describe('thumbprints (pinned vectors, not computed by the tested code)', () => {
	test('RFC 8037 appendix A.3: the Ed25519 key', async () => {
		expect(
			await jwkThumbprint({
				kty: 'OKP',
				crv: 'Ed25519',
				x: '11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo',
			}),
		).toBe('kPrK_qmxVWaYVA9wwBF6Iuo3vVzz7TxHCTwXBygrS4k');
	});

	test('RFC 7517 appendix A.1: a P-256 key, as jose 6.2.18 computes it', async () => {
		expect(
			await jwkThumbprint({
				kty: 'EC',
				crv: 'P-256',
				x: 'f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU',
				y: 'x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0',
			}),
		).toBe('oKIywvGUpTVTyxMQ3bwIIeQUudfr_CkLMjCE19ECD-U');
	});
});

describe('cnf.jkt that is not a string is refused', () => {
	for (const jkt of [123, '', {}, null, ['x']]) {
		test(`cnf.jkt = ${JSON.stringify(jkt)}`, async () => {
			const token = await signWith(key, {
				iss: issuerOf('acme'),
				aud: AUD,
				exp: now + 600,
				iat: now,
				sub: 'ada',
				client_id: 'web',
				jti: crypto.randomUUID(),
				cnf: { jkt },
			});
			const result = await call(build(), {
				token,
				scheme: 'Bearer',
				proof: null,
			});
			expect(result.response.status).toBe(401);
			expect(result.reason).toBe('malformed');
		});
	}
});

describe('proof header and claims', () => {
	test('typ is compared case-sensitively', async () => {
		const { token, proof } = await proofFor({ header: { typ: 'DPoP+JWT' } });
		await refused({ token, proof }, 'dpop_proof_type');
	});

	test('a crit header is refused: extensions are not understood', async () => {
		const { token, proof } = await proofFor({ header: { crit: ['exp'] } });
		await refused({ token, proof }, 'dpop_proof_malformed');
	});

	test('jti is capped at 256 characters', async () => {
		const ok = await proofFor({ claims: { jti: 'a'.repeat(256) } });
		expect((await call(build(), ok)).response.status).toBe(200);
		const long = await proofFor({ claims: { jti: 'a'.repeat(257) } });
		await refused(long, 'dpop_proof_jti');
		const number = await proofFor({ claims: { jti: 7 } });
		await refused(number, 'dpop_proof_jti');
	});

	test('the replay entry lives past the iat window by a margin', async () => {
		const ttls: number[] = [];
		const replay: DpopReplayStore = {
			async claim(_key, ttlMs) {
				ttls.push(ttlMs);
				return true;
			},
		};
		const app = build({ replay });
		const given = await proofFor({});
		expect((await call(app, given)).response.status).toBe(200);
		// (60 s window + 5 s skew) + 5 s margin
		expect(ttls).toEqual([70_000]);
	});

	test('algorithms: ["ES256"] refuses an EdDSA proof and says so in the challenge', async () => {
		const ed = await dpopClient('EdDSA');
		const token = await tokenFor(ed.jkt);
		const proof = await ed.proof({ url: `${ORIGIN}/me`, token });
		const app = build({ algorithms: ['ES256'] });
		const result = await call(app, { token, proof });
		expect(result.reason).toBe('dpop_proof_algorithm');
		expect(result.response.headers.get('www-authenticate')).toContain(
			'algs="ES256"',
		);
		const missing = await app.request('/me');
		expect(missing.headers.get('www-authenticate')).toBe(
			'Bearer, DPoP algs="ES256"',
		);
	});
});

describe('htu normalisation', () => {
	const accepted = async (url: string) => {
		const given = await proofFor({ url });
		return (await call(build(), given)).response.status;
	};

	test('scheme and host compare without case, a default port is the same origin', async () => {
		expect(await accepted('HTTPS://API.TEST/me')).toBe(200);
		expect(await accepted('https://api.test:443/me')).toBe(200);
	});

	test('the path is exact: a trailing slash is another URL', async () => {
		expect(await accepted('https://api.test/me/')).toBe(401);
	});

	test('a htu with userinfo is refused', async () => {
		expect(await accepted('https://user:pw@api.test/me')).toBe(401);
		const given = await proofFor({ url: 'https://user@api.test/me' });
		await refused(given, 'dpop_proof_url');
	});
});

describe('htu cannot replace the configured origin through the request path', () => {
	const attack = async (htu: string, path: string) => {
		const token = await tokenFor();
		const proof = await client.proof({ url: htu, token });
		return call(build(), { token, proof, path });
	};

	test('sameUrl: a path starting with // or /\\ is a path, never a host', () => {
		expect(sameUrl('https://evil.com/x', ORIGIN, '//evil.com/x')).toBe(false);
		expect(sameUrl('https://evil.com/x', ORIGIN, '/\\evil.com/x')).toBe(false);
		expect(sameUrl('https://api.test/me', ORIGIN, '//api.test/me')).toBe(false);
		expect(
			sameUrl('https://api.test//evil.com/x', ORIGIN, '//evil.com/x'),
		).toBe(true);
		expect(sameUrl('https://api.test/me', ORIGIN, '/me')).toBe(true);
	});

	test('a proof for another host is refused when the request path names that host', async () => {
		for (const [htu, path] of [
			['https://evil.com/x', `${ORIGIN}//evil.com/x`],
			['https://evil.com/x', `${ORIGIN}/\\evil.com/x`],
			['https://api.test/me', `${ORIGIN}//api.test/me`],
		] as const) {
			const { response, reason } = await attack(htu, path);
			expect(response.status).toBe(401);
			expect(reason).toBe('dpop_proof_url');
		}
	});
});

describe('a malformed cnf.jkt is refused by the guard itself', () => {
	const cnfs: unknown[] = [
		{ jkt: 123 },
		{ jkt: '' },
		{ jkt: {} },
		{ jkt: null },
		{ jkt: ['x'] },
		'x',
		123,
		[],
		null,
	];
	for (const cnf of cnfs) {
		test(`cnf = ${JSON.stringify(cnf)}, with a verifier that has no profile`, async () => {
			const verifier: Verifier = {
				verify: async () => ({
					ok: true,
					// parsed, so that it is not typed as the verified claims it must not be
					claims: JSON.parse(JSON.stringify({ sub: 'ada', cnf })),
				}),
			};
			const resolved = resolveDpop({
				origin: ORIGIN,
				replay: memoryDpopReplayStore(),
			});
			const g = guard({
				jwt: verifier,
				schema: {
					'~standard': {
						version: 1,
						vendor: 'test',
						validate: () => ({ issues: [{ message: 'never reached' }] }),
					},
				},
				dpop: resolved,
			});
			const app = alxia()
				.use(g)
				.get('/me', ({ reply }) => reply(200, {}));
			for (const scheme of ['Bearer', 'DPoP']) {
				const response = await app.request('/me', {
					headers: { authorization: `${scheme} x.y.z` },
				});
				expect(response.status).toBe(401);
				expect(((await response.json()) as { reason: string }).reason).toBe(
					'dpop_malformed',
				);
			}
		});
	}
});

describe('hmacDpopNonce options', () => {
	for (const ttlMs of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
		test(`ttlMs ${ttlMs} is refused`, () => {
			expect(() =>
				hmacDpopNonce({ secret: 'a-secret-of-16-chars!', ttlMs }),
			).toThrow('clavix: the dpop nonce ttlMs must be a finite number above 0');
		});
	}
});

describe('answers', () => {
	test('a DPoP refusal under errors: "problem" is an RFC 9457 problem with the challenge', async () => {
		const app = build({}, { problem: true });
		const response = await app.request('/me', {
			headers: { authorization: `DPoP ${await tokenFor()}` },
		});
		expect(response.status).toBe(401);
		expect(response.headers.get('content-type')).toContain(
			'application/problem+json',
		);
		expect(response.headers.get('www-authenticate')).toContain(
			'error="invalid_dpop_proof"',
		);
		const body = (await response.json()) as { reason: string; detail: string };
		expect(body.reason).toBe('dpop_proof_missing');
		expect(body.detail).toBe('The bearer token is refused: dpop_proof_missing');
	});

	test('a bound token in the cookie is refused: dpop_required', async () => {
		const app = build({}, { cookie: 'session' });
		const response = await app.request('/me', {
			headers: { cookie: `session=${await tokenFor()}` },
		});
		expect(response.status).toBe(401);
		expect(((await response.json()) as { reason: string }).reason).toBe(
			'dpop_required',
		);
	});

	test('the DPoP scheme on an API without dpop is dpop_unsupported, with a Bearer challenge', async () => {
		const auth = clavix({
			issuers: { [issuerOf('acme')]: 'acme' },
			audience: AUD,
		});
		const app = alxia()
			.use(auth.bearer())
			.get('/me', ({ reply }) => reply(200, {}));
		const response = await app.request('/me', {
			headers: { authorization: `DPoP ${await tokenFor(null)}` },
		});
		expect(response.status).toBe(401);
		expect(((await response.json()) as { reason: string }).reason).toBe(
			'dpop_unsupported',
		);
		expect(response.headers.get('www-authenticate')).toBe(
			'Bearer error="invalid_token"',
		);
	});

	test('a DPoP request whose token fails verification gets a DPoP challenge', async () => {
		const response = await build().request('/me', {
			headers: { authorization: 'DPoP not.a.token' },
		});
		expect(response.status).toBe(401);
		expect(response.headers.get('www-authenticate')).toBe(
			'DPoP error="invalid_token", algs="ES256 EdDSA"',
		);
		const bearer = await build().request('/me', {
			headers: { authorization: 'Bearer not.a.token' },
		});
		expect(bearer.headers.get('www-authenticate')).toBe(
			'Bearer error="invalid_token"',
		);
	});

	test('a replay store that throws fails the request, never lets the proof through', async () => {
		const replay: DpopReplayStore = {
			claim: async () => {
				throw new Error('redis down');
			},
		};
		const given = await proofFor({});
		const response = await build({ replay }).request('/me', {
			headers: {
				authorization: `DPoP ${given.token}`,
				dpop: given.proof,
			},
		});
		expect(response.status).toBe(500);
	});
});

describe('nonce rotation', () => {
	test('a fresh DPoP-Nonce rides the 200 when the accepted one is near its end', async () => {
		const nonce: DpopNonce = {
			issue: () => 'n-new',
			accepts: (value) => value === 'n-old',
			renew: () => 'n-next',
		};
		const given = await proofFor({ claims: { nonce: 'n-old' } });
		const response = await build({ nonce }).request('/me', {
			headers: {
				authorization: `DPoP ${given.token}`,
				dpop: given.proof,
			},
		});
		expect(response.status).toBe(200);
		expect(response.headers.get('dpop-nonce')).toBe('n-next');
	});

	test('no header while the nonce has time left', async () => {
		const nonce: DpopNonce = {
			issue: () => 'n-new',
			accepts: () => true,
			renew: () => undefined,
		};
		const given = await proofFor({ claims: { nonce: 'n-old' } });
		const response = await build({ nonce }).request('/me', {
			headers: {
				authorization: `DPoP ${given.token}`,
				dpop: given.proof,
			},
		});
		expect(response.status).toBe(200);
		expect(response.headers.get('dpop-nonce')).toBeNull();
	});

	test('hmacDpopNonce renews past half its life only', async () => {
		const nonce = hmacDpopNonce({
			secret: 'a-secret-of-16-chars-or-more',
			ttlMs: 200,
		});
		const issued = await nonce.issue();
		expect(await nonce.renew?.(issued)).toBeUndefined();
		await Bun.sleep(120);
		const renewed = await nonce.renew?.(issued);
		expect(renewed).toBeTruthy();
		expect(await nonce.accepts(renewed as string)).toBe(true);
	});

	test('two secrets do not accept each other, and the key is derived from the secret', async () => {
		const a = hmacDpopNonce({ secret: 'a-secret-of-16-chars-or-more' });
		const b = hmacDpopNonce({ secret: 'another-secret-of-16-chars' });
		expect(await b.accepts(await a.issue())).toBe(false);
	});
});

describe('memory replay store', () => {
	test('is bounded: past maxEntries live proofs it throws instead of forgetting', async () => {
		const store = memoryDpopReplayStore({ maxEntries: 2 });
		expect(await store.claim('a', 1000)).toBe(true);
		expect(await store.claim('b', 1000)).toBe(true);
		await expect(store.claim('c', 1000)).rejects.toThrow('full');
		expect(await store.claim('a', 1000)).toBe(false);
	});

	test('drops expired entries to make room', async () => {
		const store = memoryDpopReplayStore({ maxEntries: 1 });
		expect(await store.claim('a', 1)).toBe(true);
		await Bun.sleep(5);
		expect(await store.claim('b', 1000)).toBe(true);
	});
});
