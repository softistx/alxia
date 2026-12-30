import { describe, expect, test } from 'bun:test';
import { OidcError } from '../oidc';
import { accountPictureUrl } from './client';
import { accountPictureRelay } from './index';

const API = 'https://api.example';
const SIGN_IN = 'https://app.example/sign-in';

function setup(
	answer: (request: Request) => Response | Promise<Response> = () =>
		new Response('png', {
			headers: {
				'content-type': 'image/png',
				etag: '"x"',
				'cache-control': 'private, max-age=31536000, immutable',
				'set-cookie': 'a=b',
			},
		}),
	signedIn = true,
) {
	const seen: Request[] = [];
	const loader = accountPictureRelay({
		upstream: API,
		hasSession: () => signedIn,
		signedOut: () => Response.redirect(SIGN_IN, 302),
		signRequest: (upstream) => {
			upstream.headers.set('authorization', 'DPoP t');
			upstream.headers.set('dpop', 'proof');
			return upstream;
		},
		headers: { 'x-client': 'app' },
		fetch: async (request) => {
			seen.push(request);
			return answer(request);
		},
	});
	return { loader, seen };
}

const call = (
	loader: ReturnType<typeof setup>['loader'],
	path = '/media/accounts/u1/picture?v=3',
	headers: HeadersInit = {},
	accountId = 'u1',
) =>
	loader({
		request: new Request(`https://app.example${path}`, { headers }),
		params: { accountId },
	});

describe('accountPictureRelay', () => {
	test('relays the picture, signed, with only the allowed headers back', async () => {
		const { loader, seen } = setup();
		const response = await call(loader, undefined, {
			'if-none-match': '"x"',
			range: 'bytes=0-1',
			'if-range': '"x"',
			'accept-language': 'fr',
			cookie: 'session=secret',
			authorization: 'Bearer browser',
		});
		expect(response.status).toBe(200);
		expect(await response.text()).toBe('png');
		expect(response.headers.get('cache-control')).toBe(
			'private, max-age=31536000, immutable',
		);
		expect(response.headers.get('etag')).toBe('"x"');
		expect(response.headers.get('set-cookie')).toBeNull();
		const sent = seen[0] as Request;
		expect(sent.url).toBe(`${API}/media/accounts/u1/picture?v=3`);
		expect(sent.headers.get('authorization')).toBe('DPoP t');
		expect(sent.headers.get('dpop')).toBe('proof');
		expect(sent.headers.get('x-client')).toBe('app');
		expect(sent.headers.get('if-none-match')).toBe('"x"');
		expect(sent.headers.get('range')).toBe('bytes=0-1');
		expect(sent.headers.get('if-range')).toBe('"x"');
		expect(sent.headers.get('accept-language')).toBe('fr');
		expect(sent.headers.get('cookie')).toBeNull();
		expect(sent.redirect).toBe('manual');
	});

	test('passes 304, 404 and 503 through; errors are never cached', async () => {
		for (const status of [304, 404, 503]) {
			const { loader } = setup(
				() => new Response(status === 304 ? null : '{}', { status }),
			);
			const response = await call(loader);
			expect(response.status).toBe(status);
			if (status >= 400) {
				expect(response.headers.get('cache-control')).toBe('no-store');
			}
		}
	});

	test('refuses a cross-site request before the API is called', async () => {
		const { loader, seen } = setup();
		const response = await call(loader, undefined, {
			'sec-fetch-site': 'cross-site',
		});
		expect(response.status).toBe(403);
		expect(seen).toEqual([]);
	});

	test('404 on a bad id or version before the API is called', async () => {
		const { loader, seen } = setup();
		expect((await call(loader, '/x?v=3', {}, 'a/b')).status).toBe(404);
		expect((await call(loader, '/x?v=abc')).status).toBe(404);
		expect((await call(loader, '/x?v=12345678901234')).status).toBe(404);
		expect((await call(loader, '/x?v=-1')).status).toBe(404);
		expect((await call(loader, '/x?v=1.5')).status).toBe(404);
		expect(seen).toEqual([]);
	});

	test('a version in milliseconds (13 digits) reaches the API', async () => {
		const { loader, seen } = setup();
		const response = await call(loader, '/x?v=1766275200000');
		expect(response.status).toBe(200);
		expect(seen[0]?.url).toBe(
			`${API}/media/accounts/u1/picture?v=1766275200000`,
		);
	});

	test('without a session the sign-in answer is sent, the API untouched', async () => {
		const { loader, seen } = setup(undefined, false);
		const response = await call(loader);
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe(SIGN_IN);
		expect(seen).toEqual([]);
	});

	test('a 401 from the API is the sign-in answer', async () => {
		const { loader } = setup(() => new Response('', { status: 401 }));
		expect((await call(loader)).status).toBe(302);
	});

	test('a redirect from the API is never passed to the browser', async () => {
		const { loader } = setup(
			() =>
				new Response(null, {
					status: 302,
					headers: { location: 'https://elsewhere.example/' },
				}),
		);
		const response = await call(loader);
		expect(response.status).toBe(502);
		expect(response.headers.get('location')).toBeNull();
	});

	test('502 when the API cannot be reached', async () => {
		const { loader } = setup(() => {
			throw new Error('down');
		});
		expect((await call(loader)).status).toBe(502);
	});

	test('a missing version is 0', async () => {
		const { loader, seen } = setup();
		await call(loader, '/x');
		expect(new URL((seen[0] as Request).url).searchParams.get('v')).toBe('0');
	});

	test('405 on a method other than GET and HEAD', async () => {
		const { loader } = setup();
		const response = await loader({
			request: new Request('https://app.example/x', { method: 'POST' }),
			params: { accountId: 'u1' },
		});
		expect(response.status).toBe(405);
	});
});

describe('accountPictureRelay with send', () => {
	const base = {
		upstream: API,
		hasSession: () => true,
		signedOut: () => Response.redirect(SIGN_IN, 302),
	};
	const request = () =>
		new Request('https://app.example/media/accounts/u1/picture?v=3', {
			headers: { 'if-none-match': '"x"', cookie: 'session=secret' },
		});

	test('the final Response of a sender that retried a nonce challenge is passed through', async () => {
		const calls: string[] = [];
		const loader = accountPictureRelay({
			...base,
			headers: { 'x-client': 'app' },
			send: async (upstream, source) => {
				calls.push(`${upstream.method} ${upstream.url}`);
				expect(source.headers.get('cookie')).toBe('session=secret');
				expect(upstream.headers.get('x-client')).toBe('app');
				expect(upstream.headers.get('if-none-match')).toBe('"x"');
				expect(upstream.headers.get('cookie')).toBeNull();
				const challenge = new Response('', {
					status: 401,
					headers: { 'dpop-nonce': 'n1' },
				});
				if (challenge.headers.get('dpop-nonce') === 'n1') calls.push('retry');
				return new Response('png', {
					status: 200,
					headers: {
						'content-type': 'image/png',
						etag: '"x"',
						'set-cookie': 'a=b',
					},
				});
			},
		});
		const response = await loader({
			request: request(),
			params: { accountId: 'u1' },
		});
		expect(response.status).toBe(200);
		expect(await response.text()).toBe('png');
		expect(response.headers.get('etag')).toBe('"x"');
		expect(response.headers.get('set-cookie')).toBeNull();
		expect(response.headers.get('x-content-type-options')).toBe('nosniff');
		expect(calls).toEqual([
			`GET ${API}/media/accounts/u1/picture?v=3`,
			'retry',
		]);
	});

	test('a 401 from the sender is the sign-in answer', async () => {
		const loader = accountPictureRelay({
			...base,
			send: async () => new Response('', { status: 401 }),
		});
		const response = await loader({
			request: request(),
			params: { accountId: 'u1' },
		});
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe(SIGN_IN);
	});

	test('a sender that throws a Response has it rethrown', async () => {
		const loader = accountPictureRelay({
			...base,
			send: async () => {
				throw Response.redirect(SIGN_IN, 302);
			},
		});
		const thrown = await loader({
			request: request(),
			params: { accountId: 'u1' },
		}).catch((e: unknown) => e);
		expect(thrown).toBeInstanceOf(Response);
	});

	test('a sender that meets an issuer outage is a 503', async () => {
		const loader = accountPictureRelay({
			...base,
			send: async () => {
				throw new OidcError('refresh-failed', 'down', undefined, {
					transient: true,
				});
			},
		});
		const response = await loader({
			request: request(),
			params: { accountId: 'u1' },
		});
		expect(response.status).toBe(503);
	});

	test('a sender that throws is a 502', async () => {
		const loader = accountPictureRelay({
			...base,
			send: async () => {
				throw new Error('down');
			},
		});
		const response = await loader({
			request: request(),
			params: { accountId: 'u1' },
		});
		expect(response.status).toBe(502);
	});

	test('exactly one of signRequest and send is accepted', () => {
		// @ts-expect-error both
		accountPictureRelay({
			...base,
			signRequest: (u: Request) => u,
			send: async () => new Response(),
		});
		// @ts-expect-error neither
		accountPictureRelay({ ...base });
	});
});

describe('accountPictureUrl', () => {
	test('builds the path with the version', () => {
		expect(accountPictureUrl('u1', 3)).toBe('/media/accounts/u1/picture?v=3');
		expect(accountPictureUrl('u1')).toBe('/media/accounts/u1/picture?v=0');
		expect(accountPictureUrl('a/b', '7')).toBe(
			'/media/accounts/a%2Fb/picture?v=7',
		);
	});
});
