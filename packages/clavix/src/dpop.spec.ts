import { afterAll, describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { dpopClient } from '../test/dpop';
import { issuerServer, signWith, testKey } from '../test/issuer';
import { clavix } from './clavix';
import { hmacDpopNonce, memoryDpopReplayStore } from './dpop';

const AUD = 'https://api.test';
const ORIGIN = 'https://api.test';
const now = Math.floor(Date.now() / 1000);
const key = await testKey('k1');
const { server, issuerOf } = issuerServer(new Map([['acme', [key.jwk]]]));
afterAll(() => void server.stop(true));

const build = (extra: Record<string, unknown> = {}) => {
	const auth = clavix({
		issuers: { [issuerOf('acme')]: 'acme' },
		audience: AUD,
		dpop: { origin: ORIGIN, replay: memoryDpopReplayStore(), ...extra },
	});
	return alxia()
		.use(auth.bearer())
		.get('/me', ({ user, reply }) => reply(200, { sub: user.subject }))
		.post('/things', ({ reply }) => reply(200, { ok: true }));
};

const client = await dpopClient();
const tokenFor = async (jkt: string | null = client.jkt) =>
	signWith(key, {
		iss: issuerOf('acme'),
		aud: AUD,
		exp: now + 600,
		iat: now,
		sub: 'ada',
		client_id: 'web',
		jti: crypto.randomUUID(),
		...(jkt === null ? {} : { cnf: { jkt } }),
	});

interface Call {
	readonly token?: string;
	readonly proof?: string | null;
	readonly path?: string;
	readonly method?: string;
	readonly scheme?: string;
}
async function call(app: ReturnType<typeof build>, c: Call = {}) {
	const token = c.token ?? (await tokenFor());
	const headers: Record<string, string> = {
		authorization: `${c.scheme ?? 'DPoP'} ${token}`,
	};
	const path = c.path ?? '/me';
	const proof =
		c.proof === undefined
			? await client.proof({
					method: c.method ?? 'GET',
					url: `${ORIGIN}${path}`,
					token,
				})
			: c.proof;
	if (proof !== null) headers['dpop'] = proof;
	const response = await app.request(path, {
		method: c.method ?? 'GET',
		headers,
	});
	const body = (await response.json()) as { reason?: string };
	return { response, reason: body.reason };
}

const refused = async (c: Call, reason: string, error?: string) => {
	const result = await call(build(), c);
	expect(result.response.status).toBe(401);
	expect(result.reason).toBe(reason);
	if (error !== undefined) {
		expect(result.response.headers.get('www-authenticate')).toContain(
			`error="${error}"`,
		);
	}
};

describe('DPoP proof', () => {
	test('a valid proof is accepted (ES256 and EdDSA)', async () => {
		const ok = await call(build());
		expect(ok.response.status).toBe(200);
		const ed = await dpopClient('EdDSA');
		const token = await tokenFor(ed.jkt);
		const proof = await ed.proof({ url: `${ORIGIN}/me`, token });
		const response = await build().request('/me', {
			headers: { authorization: `DPoP ${token}`, dpop: proof },
		});
		expect(response.status).toBe(200);
	});

	test('htu is the public origin, whatever host the proxy forwards, and the query is ignored', async () => {
		const token = await tokenFor();
		const proof = await client.proof({ url: `${ORIGIN}/me?x=1#f`, token });
		const response = await build().request('http://internal:3000/me?x=1', {
			headers: { authorization: `DPoP ${token}`, dpop: proof },
		});
		expect(response.status).toBe(200);
	});

	test('no proof', () =>
		refused({ proof: null }, 'dpop_proof_missing', 'invalid_dpop_proof'));

	test('not a JWT', () =>
		refused({ proof: 'abc' }, 'dpop_proof_malformed', 'invalid_dpop_proof'));

	test('typ must be dpop+jwt', async () => {
		const token = await tokenFor();
		const proof = await client.proof({
			url: `${ORIGIN}/me`,
			token,
			header: { typ: 'JWT' },
		});
		await refused({ token, proof }, 'dpop_proof_type', 'invalid_dpop_proof');
	});

	test('alg must be ES256 or EdDSA', async () => {
		const token = await tokenFor();
		const proof = await client.proof({
			url: `${ORIGIN}/me`,
			token,
			header: { alg: 'HS256' },
		});
		await refused({ token, proof }, 'dpop_proof_algorithm');
	});

	test('the header jwk must be a public key', async () => {
		const token = await tokenFor();
		const noKey = await client.proof({
			url: `${ORIGIN}/me`,
			token,
			header: { jwk: undefined },
		});
		await refused({ token, proof: noKey }, 'dpop_proof_key');
		const priv = await client.proof({
			url: `${ORIGIN}/me`,
			token,
			header: { jwk: { ...client.jwk, d: 'AAAA' } },
		});
		await refused({ token, proof: priv }, 'dpop_proof_key');
	});

	test('the signature must verify with the header key', async () => {
		const token = await tokenFor();
		const other = await dpopClient();
		const proof = await client.proof({
			url: `${ORIGIN}/me`,
			token,
			header: { jwk: other.jwk },
		});
		await refused({ token, proof }, 'dpop_proof_signature');
	});

	test('htm must be the request method', async () => {
		const token = await tokenFor();
		const proof = await client.proof({
			method: 'POST',
			url: `${ORIGIN}/me`,
			token,
		});
		await refused({ token, proof }, 'dpop_proof_method');
	});

	test('htu must be the public URL of the request', async () => {
		const token = await tokenFor();
		for (const url of [
			`${ORIGIN}/other`,
			'https://evil.test/me',
			'http://api.test/me',
		]) {
			const proof = await client.proof({ url, token });
			await refused({ token, proof }, 'dpop_proof_url');
		}
	});

	test('iat must be fresh: not too old, not in the future', async () => {
		const token = await tokenFor();
		const at = Math.floor(Date.now() / 1000);
		for (const iat of [at - 120, at + 120]) {
			const proof = await client.proof({
				url: `${ORIGIN}/me`,
				token,
				claims: { iat },
			});
			await refused({ token, proof }, 'dpop_proof_iat');
		}
		const noIat = await client.proof({
			url: `${ORIGIN}/me`,
			token,
			claims: { iat: undefined },
		});
		await refused({ token, proof: noIat }, 'dpop_proof_iat');
	});

	test('jti is required', async () => {
		const token = await tokenFor();
		const proof = await client.proof({
			url: `${ORIGIN}/me`,
			token,
			claims: { jti: undefined },
		});
		await refused({ token, proof }, 'dpop_proof_jti');
	});

	test('ath must hash the access token', async () => {
		const token = await tokenFor();
		const proof = await client.proof({
			url: `${ORIGIN}/me`,
			token: await tokenFor(),
		});
		await refused({ token, proof }, 'dpop_proof_ath');
		const none = await client.proof({ url: `${ORIGIN}/me` });
		await refused({ token, proof: none }, 'dpop_proof_ath');
	});

	test("the proof key's thumbprint must equal cnf.jkt", async () => {
		const token = await tokenFor((await dpopClient()).jkt);
		const proof = await client.proof({ url: `${ORIGIN}/me`, token });
		await refused({ token, proof }, 'dpop_proof_thumbprint');
	});

	test('a proof is single use: a replay is refused', async () => {
		const app = build();
		const token = await tokenFor();
		const proof = await client.proof({ url: `${ORIGIN}/me`, token });
		expect((await call(app, { token, proof })).response.status).toBe(200);
		const replay = await call(app, { token, proof });
		expect(replay.response.status).toBe(401);
		expect(replay.reason).toBe('dpop_proof_replay');
		expect(replay.response.headers.get('www-authenticate')).toContain(
			'invalid_dpop_proof',
		);
	});

	test('a refused proof is not remembered', async () => {
		const app = build();
		const token = await tokenFor();
		const proof = await client.proof({ url: `${ORIGIN}/me`, token });
		// wrong method first: refused, so its jti stays free
		expect(
			(await call(app, { token, proof, method: 'POST', path: '/me' })).response
				.status,
		).toBe(401);
		expect((await call(app, { token, proof })).response.status).toBe(200);
	});

	test('a proof is not valid for another token of the same key', async () => {
		const proof = await client.proof({
			url: `${ORIGIN}/me`,
			token: await tokenFor(),
		});
		await refused({ proof }, 'dpop_proof_ath');
	});
});

describe('bound and unbound tokens', () => {
	test('a token with cnf.jkt as Bearer is refused with a DPoP challenge', async () => {
		const result = await call(build(), { scheme: 'Bearer', proof: null });
		expect(result.response.status).toBe(401);
		expect(result.reason).toBe('dpop_required');
		expect(result.response.headers.get('www-authenticate')).toContain(
			'DPoP error="invalid_token"',
		);
	});

	test('a token with cnf.jkt as Bearer is refused when DPoP is not configured', async () => {
		const auth = clavix({
			issuers: { [issuerOf('acme')]: 'acme' },
			audience: AUD,
		});
		const app = alxia()
			.use(auth.bearer())
			.get('/me', ({ reply }) => reply(200, {}));
		const response = await app.request('/me', {
			headers: { authorization: `Bearer ${await tokenFor()}` },
		});
		expect(response.status).toBe(401);
		expect(((await response.json()) as { reason: string }).reason).toBe(
			'dpop_required',
		);
	});

	test('the DPoP scheme without dpop options is refused, not downgraded', async () => {
		const auth = clavix({
			issuers: { [issuerOf('acme')]: 'acme' },
			audience: AUD,
		});
		const app = alxia()
			.use(auth.bearer())
			.get('/me', ({ reply }) => reply(200, {}));
		const token = await tokenFor();
		const response = await app.request('/me', {
			headers: {
				authorization: `DPoP ${token}`,
				dpop: await client.proof({ url: `${ORIGIN}/me`, token }),
			},
		});
		expect(response.status).toBe(401);
	});

	test('an unbound token under the DPoP scheme is refused', async () => {
		const token = await tokenFor(null);
		const proof = await client.proof({ url: `${ORIGIN}/me`, token });
		await refused({ token, proof }, 'dpop_unbound', 'invalid_token');
	});

	test('an unbound token as Bearer still works', async () => {
		const result = await call(build(), {
			token: await tokenFor(null),
			scheme: 'Bearer',
			proof: null,
		});
		expect(result.response.status).toBe(200);
	});

	test('a missing token offers both schemes', async () => {
		const response = await build().request('/me');
		expect(response.status).toBe(401);
		expect(response.headers.get('www-authenticate')).toBe(
			'Bearer, DPoP algs="ES256 EdDSA"',
		);
	});
});

describe('DPoP-Nonce', () => {
	const nonce = hmacDpopNonce({ secret: 'a-secret-of-16-chars-or-more' });

	test('a proof without a nonce is answered use_dpop_nonce with a fresh one', async () => {
		const result = await call(build({ nonce }));
		expect(result.response.status).toBe(401);
		expect(result.reason).toBe('dpop_nonce');
		expect(result.response.headers.get('www-authenticate')).toContain(
			'error="use_dpop_nonce"',
		);
		const issued = result.response.headers.get('dpop-nonce');
		expect(issued).toBeTruthy();
		// the retry with that nonce passes
		const app = build({ nonce });
		const token = await tokenFor();
		const proof = await client.proof({
			url: `${ORIGIN}/me`,
			token,
			claims: { nonce: issued },
		});
		expect((await call(app, { token, proof })).response.status).toBe(200);
	});

	test('a forged or expired nonce is refused', async () => {
		const forged = await call(build({ nonce }), {
			proof: await client.proof({
				url: `${ORIGIN}/me`,
				claims: { nonce: 'x.y' },
			}),
		});
		expect(forged.response.status).toBe(401);
		const short = hmacDpopNonce({
			secret: 'a-secret-of-16-chars-or-more',
			ttlMs: 1,
		});
		const old = await short.issue();
		await Bun.sleep(10);
		expect(await short.accepts(old)).toBe(false);
		expect(await nonce.accepts(await nonce.issue())).toBe(true);
	});
});

describe('options', () => {
	test('are checked at startup', () => {
		const base = { issuers: ['https://a.test'], audience: AUD };
		const replay = memoryDpopReplayStore();
		expect(() =>
			clavix({ ...base, dpop: { origin: 'https://api.test/x', replay } }),
		).toThrow(TypeError);
		expect(() => clavix({ ...base, dpop: { origin: 'nope', replay } })).toThrow(
			TypeError,
		);
		expect(() =>
			clavix({ ...base, dpop: { origin: ORIGIN } as never }),
		).toThrow(TypeError);
		expect(() =>
			clavix({ ...base, dpop: { origin: ORIGIN, replay, algorithms: [] } }),
		).toThrow(TypeError);
	});

	test('the memory store claims once per key', async () => {
		const store = memoryDpopReplayStore();
		expect(await store.claim('a', 1000)).toBe(true);
		expect(await store.claim('a', 1000)).toBe(false);
		expect(await store.claim('b', 1000)).toBe(true);
		expect(await store.claim('c', 1)).toBe(true);
		await Bun.sleep(5);
		expect(await store.claim('c', 1)).toBe(true);
	});
});
