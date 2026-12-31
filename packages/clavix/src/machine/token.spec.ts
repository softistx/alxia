import { describe, expect, test } from 'bun:test';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
	jwkThumbprint,
	memoryDpopReplayStore,
	resolveDpop,
	verifyProof,
} from '../dpop';
import * as machineSubpath from './index';
import {
	ClavixMachineError,
	type TokenSourceOptions,
	tokenSource,
} from './index';

const ORIGIN = 'https://issuer.example';
const API = 'https://orders.example/v1/orders';
const AUDIENCE = 'https://orders.example';

const asFetch = (
	run: (input: string | URL | Request, init?: RequestInit) => Promise<Response>,
): typeof fetch => Object.assign(run, { preconnect: () => undefined });

const json = (body: unknown, init: ResponseInit = {}) =>
	new Response(JSON.stringify(body), {
		headers: { 'content-type': 'application/json', ...init.headers },
		status: init.status ?? 200,
	});

interface Seen {
	url: string;
	headers: Headers;
	body: string;
}

function server(
	options: {
		type?: 'Bearer' | 'DPoP';
		nonce?: boolean;
		api?: (n: number) => Response;
	} = {},
) {
	const seen: Seen[] = [];
	let tokens = 0;
	let apiCalls = 0;
	const claimsOf = (headers: Headers) =>
		JSON.parse(
			Buffer.from(
				headers.get('dpop')?.split('.')[1] ?? '',
				'base64url',
			).toString(),
		);
	const fetcher = asFetch(async (input, init) => {
		const url = String(input);
		const headers = new Headers(init?.headers);
		seen.push({ url, headers, body: String(init?.body ?? '') });
		if (
			options.nonce &&
			headers.has('dpop') &&
			claimsOf(headers).nonce !== 'n-1'
		) {
			return url.endsWith('/token')
				? json(
						{ error: 'use_dpop_nonce' },
						{ status: 400, headers: { 'dpop-nonce': 'n-1' } },
					)
				: new Response(null, {
						status: 401,
						headers: {
							'dpop-nonce': 'n-1',
							'www-authenticate': 'DPoP error="use_dpop_nonce"',
						},
					});
		}
		if (url === `${ORIGIN}/token`) {
			tokens += 1;
			return json({
				access_token: `tok-${tokens}`,
				token_type: options.type ?? 'Bearer',
				expires_in: 600,
			});
		}
		apiCalls += 1;
		return options.api?.(apiCalls) ?? json({ ok: true });
	});
	return { seen, fetcher, tokens: () => tokens };
}

const make = (fetcher: typeof fetch, extra: Partial<TokenSourceOptions> = {}) =>
	tokenSource({
		origin: ORIGIN,
		audience: AUDIENCE,
		clientId: 'worker',
		clientSecret: 's3cret',
		scope: 'orders:read orders:write',
		fetch: fetcher,
		...extra,
	});

describe('the machine subpath', () => {
	test('exports tokenSource (regression: it was internal)', () => {
		expect(typeof machineSubpath.tokenSource).toBe('function');
	});
});

describe('tokenSource for any audience and scope', () => {
	test('asks client_credentials for the given resource and scope, as Bearer', async () => {
		const s = server();
		const token = await make(s.fetcher).get();
		expect(token.type).toBe('Bearer');
		const form = new URLSearchParams(s.seen[0]?.body);
		expect(form.get('grant_type')).toBe('client_credentials');
		expect(form.get('resource')).toBe(AUDIENCE);
		expect(form.get('scope')).toBe('orders:read orders:write');
		expect(s.seen[0]?.headers.has('dpop')).toBe(false);
	});

	test('shares one request between concurrent callers and caches it', async () => {
		const s = server();
		const source = make(s.fetcher);
		await Promise.all([source.get(), source.get(), source.get()]);
		await source.get();
		expect(s.tokens()).toBe(1);
	});

	test('invalidate forgets the refused token', async () => {
		const s = server();
		const source = make(s.fetcher);
		const first = await source.get();
		source.invalidate(first);
		expect((await source.get()).value).toBe('tok-2');
	});

	test('send puts the token in the authorization header, and asks again once after a 401', async () => {
		const s = server({
			api: (n) =>
				n === 1 ? new Response(null, { status: 401 }) : json({ ok: true }),
		});
		const response = await make(s.fetcher).send(API, { method: 'GET' });
		expect(response.status).toBe(200);
		const calls = s.seen.filter((x) => x.url === API);
		expect(calls.map((x) => x.headers.get('authorization'))).toEqual([
			'Bearer tok-1',
			'Bearer tok-2',
		]);
		expect(s.tokens()).toBe(2);
	});

	test('a second 401 is returned, not looped on', async () => {
		const s = server({ api: () => new Response(null, { status: 401 }) });
		const response = await make(s.fetcher).send(API, { method: 'GET' });
		expect(response.status).toBe(401);
		expect(s.seen.filter((x) => x.url === API)).toHaveLength(2);
	});

	test('a refused client is a token_refused error', async () => {
		const fetcher = asFetch(async () =>
			json({ error: 'invalid_scope' }, { status: 400 }),
		);
		const error = await make(fetcher)
			.get()
			.catch((e: unknown) => e);
		expect(error).toMatchObject({
			reason: 'token_refused',
			code: 'invalid_scope',
		});
	});

	test('reads the secret from a file and refuses bad settings at construction', () => {
		const dir = mkdtempSync(join(tmpdir(), 'token-source-'));
		const path = join(dir, 'secret');
		writeFileSync(path, 's3cret\n');
		chmodSync(path, 0o600);
		const s = server();
		expect(() =>
			make(s.fetcher, { clientSecret: undefined, clientSecretFile: path }),
		).not.toThrow();
		expect(() => make(s.fetcher, { clientSecret: undefined })).toThrow(
			/clientSecret or clientSecretFile/,
		);
		expect(() => make(s.fetcher, { origin: 'http://issuer.example' })).toThrow(
			/https/,
		);
		expect(() => make(s.fetcher, { audience: ' ' })).toThrow(/audience/);
	});
});

describe('tokenSource when the token endpoint refuses', () => {
	/** A token endpoint that answers `first` once, then a token. */
	function flaky(first: () => Response) {
		let calls = 0;
		const fetcher = asFetch(async () => {
			calls += 1;
			return calls === 1
				? first()
				: json({ access_token: 'tok-ok', expires_in: 600 });
		});
		return { source: make(fetcher), calls: () => calls };
	}

	test.each([
		[429, 'temporarily_unavailable', '5', 5000],
		[429, 'rate_limited', '5', 5000],
		[429, undefined, undefined, undefined],
		[408, undefined, undefined, undefined],
		[400, 'temporarily_unavailable', undefined, undefined],
		[400, 'slow_down', undefined, undefined],
	])(
		'%i %s is a retryable token_refused, and the next call asks again',
		async (status, code, header, retryAfterMs) => {
			const { source, calls } = flaky(() =>
				json(code === undefined ? {} : { error: code }, {
					status,
					headers: header === undefined ? {} : { 'retry-after': header },
				}),
			);
			const error = await source.get().catch((e: unknown) => e);
			expect(error).toMatchObject({
				reason: 'token_refused',
				status,
				retryable: true,
			});
			expect((error as ClavixMachineError).code).toBe(code);
			expect((error as ClavixMachineError).retryAfterMs).toBe(retryAfterMs);
			expect((await source.get()).value).toBe('tok-ok');
			expect(calls()).toBe(2);
		},
	);

	test('concurrent callers share the failure, not the one after it', async () => {
		const { source, calls } = flaky(() => json({}, { status: 429 }));
		const results = await Promise.allSettled([source.get(), source.get()]);
		expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
		expect(calls()).toBe(1);
		expect((await source.get()).value).toBe('tok-ok');
	});

	test.each([
		[401, 'invalid_client'],
		[400, 'invalid_grant'],
		[400, 'invalid_scope'],
		[400, 'unauthorized_client'],
		[403, undefined],
	])('%i %s stays final', async (status, code) => {
		const { source } = flaky(() =>
			json(code === undefined ? {} : { error: code }, { status }),
		);
		const error = await source.get().catch((e: unknown) => e);
		expect(error).toMatchObject({
			reason: 'token_refused',
			status,
			retryable: false,
		});
	});
});

describe('tokenSource with dpop: true', () => {
	test('the /token request carries a proof and the bound token is sent as DPoP with its own proof', async () => {
		const s = server({ type: 'DPoP' });
		const source = make(s.fetcher, { dpop: true });
		await source.send(API, { method: 'POST', body: '{}' });
		await source.send(API, { method: 'POST', body: '{}' });
		const [tokenRequest, first, second] = s.seen;
		expect(tokenRequest?.headers.has('dpop')).toBe(true);
		expect(first?.headers.get('authorization')).toBe('DPoP tok-1');
		const proofOf = (x?: Seen) => x?.headers.get('dpop') ?? null;
		expect(proofOf(first)).not.toBe(proofOf(second));
		const key = JSON.parse(
			Buffer.from(
				(proofOf(first) ?? '').split('.')[0] ?? '',
				'base64url',
			).toString(),
		).jwk;
		const result = await verifyProof(
			{
				proof: proofOf(first),
				method: 'POST',
				path: '/v1/orders',
				accessToken: 'tok-1',
				jkt: await jwkThumbprint(key),
			},
			resolveDpop({
				origin: 'https://orders.example',
				replay: memoryDpopReplayStore(),
			}),
		);
		expect(result).toEqual({ ok: true });
	});

	test('use_dpop_nonce from /token and from the API is answered once', async () => {
		const s = server({ type: 'DPoP', nonce: true });
		const response = await make(s.fetcher, { dpop: true }).send(API, {
			method: 'GET',
		});
		expect(response.status).toBe(200);
		expect(s.tokens()).toBe(1);
	});
});
