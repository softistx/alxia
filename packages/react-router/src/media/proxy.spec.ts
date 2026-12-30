import { afterEach, describe, expect, test } from 'bun:test';
import {
	type MediaProxyOptions,
	proxyMediaRead,
	proxyMediaWrite,
} from './index';

const KEY = '0f8fad5b-d9cb-469f-a165-70867728950e';

interface Seen {
	method: string;
	path: string;
	headers: Headers;
	body: string;
}

let servers: Array<ReturnType<typeof Bun.serve>> = [];
afterEach(async () => {
	for (const s of servers) await s.stop(true);
	servers = [];
});

/** A fake API recording what it got, answering with `handler`. */
function upstream(
	handler: (request: Request) => Response | Promise<Response> = () =>
		new Response('bytes', { headers: { 'content-type': 'image/png' } }),
) {
	const seen: Seen[] = [];
	const server = Bun.serve({
		port: 0,
		idleTimeout: 0,
		async fetch(request) {
			const copy = request.clone();
			seen.push({
				method: request.method,
				path: new URL(request.url).pathname,
				headers: request.headers,
				body: request.body === null ? '' : await copy.text(),
			});
			return handler(request);
		},
	});
	servers.push(server);
	return { url: `http://localhost:${server.port}`, seen };
}

const options = (
	url: string,
	extra: Partial<MediaProxyOptions> = {},
): MediaProxyOptions => ({
	api: url,
	kinds: { avatars: { maxBytes: 100 }, 'question-files': { maxBytes: 1000 } },
	getToken: () => 'session-token',
	...extra,
});

const get = (path: string, init: RequestInit = {}) =>
	new Request(`http://app.example${path}`, init);

describe('reading', () => {
	test('relays a file with the session bearer and the client headers', async () => {
		const up = upstream();
		const response = await proxyMediaRead(
			{
				request: get(`/media/avatars/${KEY}?x=1`, {
					headers: {
						cookie: 'sid=1',
						'x-api-key': 'k',
						authorization: 'Bearer evil',
					},
				}),
			},
			options(up.url, {
				headers: { 'x-client': 'web', 'x-proxy-secret': 's' },
			}),
		);
		expect(response.status).toBe(200);
		expect(await response.text()).toBe('bytes');
		const seen = up.seen[0];
		expect(seen?.path).toBe(`/media/avatars/${KEY}`);
		expect(seen?.headers.get('authorization')).toBe('Bearer session-token');
		expect(seen?.headers.get('x-client')).toBe('web');
		expect(seen?.headers.get('x-proxy-secret')).toBe('s');
		expect(seen?.headers.get('cookie')).toBeNull();
		expect(seen?.headers.get('x-api-key')).toBeNull();
	});

	test('a rendition goes to the API with its size', async () => {
		const up = upstream();
		await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}/thumb`) },
			options(up.url),
		);
		expect(up.seen[0]?.path).toBe(`/media/avatars/${KEY}/thumb`);
	});

	test('apiPrefix and prefix move the paths', async () => {
		const up = upstream();
		await proxyMediaRead(
			{ request: get(`/files/avatars/${KEY}`) },
			options(up.url, { prefix: '/files', apiPrefix: '/v1/media' }),
		);
		expect(up.seen[0]?.path).toBe(`/v1/media/avatars/${KEY}`);
	});

	test('Range, If-None-Match and If-Range go up; 206 and its headers come back', async () => {
		const up = upstream(
			() =>
				new Response('by', {
					status: 206,
					headers: {
						'content-range': 'bytes 0-1/5',
						'accept-ranges': 'bytes',
						etag: '"abc"',
						'cache-control': 'private, max-age=31536000, immutable',
						'x-content-type-options': 'nosniff',
						'cross-origin-resource-policy': 'same-origin',
						'content-security-policy': "sandbox; default-src 'none'",
						'content-disposition': 'inline',
					},
				}),
		);
		const response = await proxyMediaRead(
			{
				request: get(`/media/avatars/${KEY}`, {
					headers: {
						range: 'bytes=0-1',
						'if-none-match': '"abc"',
						'if-range': '"abc"',
					},
				}),
			},
			options(up.url),
		);
		const sent = up.seen[0]?.headers;
		expect(sent?.get('range')).toBe('bytes=0-1');
		expect(sent?.get('if-none-match')).toBe('"abc"');
		expect(sent?.get('if-range')).toBe('"abc"');
		expect(response.status).toBe(206);
		expect(response.headers.get('content-range')).toBe('bytes 0-1/5');
		for (const name of [
			'accept-ranges',
			'etag',
			'cache-control',
			'x-content-type-options',
			'cross-origin-resource-policy',
			'content-security-policy',
			'content-disposition',
		]) {
			expect(response.headers.get(name)).not.toBeNull();
		}
		expect(response.headers.get('cache-control')).toContain('immutable');
		expect(await response.text()).toBe('by');
	});

	test('a 304 has no body', async () => {
		const up = upstream(
			() => new Response(null, { status: 304, headers: { etag: '"abc"' } }),
		);
		const response = await proxyMediaRead(
			{
				request: get(`/media/avatars/${KEY}`, {
					headers: { 'if-none-match': '"abc"' },
				}),
			},
			options(up.url),
		);
		expect(response.status).toBe(304);
		expect(response.headers.get('etag')).toBe('"abc"');
	});

	test.each([404, 408, 413, 415, 416, 503])(
		'passes a %d through',
		async (status) => {
			const up = upstream(
				() =>
					new Response('{"error":"x"}', {
						status,
						headers: {
							'content-type': 'application/json',
							'cache-control': 'no-store',
						},
					}),
			);
			const response = await proxyMediaRead(
				{ request: get(`/media/avatars/${KEY}`) },
				options(up.url),
			);
			expect(response.status).toBe(status);
			expect(await response.text()).toBe('{"error":"x"}');
			expect(response.headers.get('cache-control')).toBe('no-store');
		},
	);

	test('a Set-Cookie of the API never reaches the browser', async () => {
		const up = upstream(
			() => new Response('x', { headers: { 'set-cookie': 'a=b' } }),
		);
		const response = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`) },
			options(up.url),
		);
		expect(response.headers.get('set-cookie')).toBeNull();
	});

	test('streams: the first chunk arrives while the API is still sending', async () => {
		let release: () => void = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const up = upstream(
			() =>
				new Response(
					new ReadableStream({
						async start(controller) {
							controller.enqueue(new TextEncoder().encode('first'));
							await gate;
							controller.enqueue(new TextEncoder().encode('second'));
							controller.close();
						},
					}),
				),
		);
		const response = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`) },
			options(up.url),
		);
		const reader = (response.body as ReadableStream<Uint8Array>).getReader();
		const first = await reader.read();
		expect(new TextDecoder().decode(first.value)).toBe('first');
		release();
		const second = await reader.read();
		expect(new TextDecoder().decode(second.value)).toBe('second');
	});

	test('without a session the read still goes, with no Authorization', async () => {
		const up = upstream();
		const response = await proxyMediaRead(
			{
				request: get(`/media/avatars/${KEY}`, {
					headers: { authorization: 'Bearer evil' },
				}),
			},
			options(up.url, { getToken: () => null }),
		);
		expect(response.status).toBe(200);
		expect(up.seen[0]?.headers.get('authorization')).toBeNull();
	});

	test('a cross-site read is a 403 and never reaches the API', async () => {
		const up = upstream();
		for (const headers of [
			{ origin: 'http://evil.example' },
			{ 'sec-fetch-site': 'cross-site' },
		]) {
			const response = await proxyMediaRead(
				{ request: get(`/media/avatars/${KEY}`, { headers }) },
				options(up.url),
			);
			expect(response.status).toBe(403);
		}
		expect(up.seen).toEqual([]);
	});

	test('the app origin option replaces the request own', async () => {
		const up = upstream();
		const response = await proxyMediaRead(
			{
				request: get(`/media/avatars/${KEY}`, {
					headers: { origin: 'https://app.example' },
				}),
			},
			options(up.url, { origin: 'https://app.example' }),
		);
		expect(response.status).toBe(200);
	});

	test.each([
		['an unknown kind', `/media/nope/${KEY}`],
		['a key that is not a UUID', '/media/avatars/..%2f..%2fgraphql'],
		['a key-less path', '/media/avatars'],
		['a path with a segment too many', `/media/avatars/${KEY}/thumb/more`],
		['a size that is not a word', `/media/avatars/${KEY}/..`],
		['another path', '/other'],
		['a prototype name', `/media/constructor/${KEY}`],
	])('%s is a 404 and never reaches the API', async (_name, path) => {
		const up = upstream();
		const response = await proxyMediaRead(
			{ request: get(path) },
			options(up.url),
		);
		expect(response.status).toBe(404);
		expect(up.seen).toEqual([]);
	});

	test('other methods are a 405', async () => {
		const up = upstream();
		const response = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`, { method: 'POST', body: 'x' }) },
			options(up.url),
		);
		expect(response.status).toBe(405);
		expect(up.seen).toEqual([]);
	});

	test('HEAD goes up as HEAD and has no body', async () => {
		const up = upstream(
			() =>
				new Response(null, { headers: { 'content-length': '5', etag: '"a"' } }),
		);
		const response = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`, { method: 'HEAD' }) },
			options(up.url),
		);
		expect(up.seen[0]?.method).toBe('HEAD');
		expect(response.status).toBe(200);
		expect(response.headers.get('etag')).toBe('"a"');
		expect(await response.text()).toBe('');
	});

	test('a redirect of the API is a 502, never sent to the browser', async () => {
		const up = upstream(
			() =>
				new Response(null, {
					status: 302,
					headers: { location: 'http://api.internal/x' },
				}),
		);
		const response = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`) },
			options(up.url),
		);
		expect(response.status).toBe(502);
		expect(await response.json()).toEqual({ error: 'unavailable' });
		expect(response.headers.get('location')).toBeNull();
	});

	test('the headers option reaches the API as written, even a name the browser may not set', async () => {
		const up = upstream();
		await proxyMediaRead(
			{
				request: get(`/media/avatars/${KEY}`, {
					headers: { 'x-api-key': 'browser' },
				}),
			},
			options(up.url, {
				headers: { 'x-api-key': 'app' },
				getToken: () => null,
			}),
		);
		expect(up.seen[0]?.headers.get('x-api-key')).toBe('app');
	});

	test('an unreachable API is a 502', async () => {
		const response = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`) },
			options('http://localhost:1'),
		);
		expect(response.status).toBe(502);
	});
});

describe('writing', () => {
	const put = (
		path: string,
		body: BodyInit | null,
		headers: HeadersInit = {},
	) =>
		get(path, {
			method: 'PUT',
			body,
			// A server gives the request the length it read; a `Request` built here does not.
			headers: {
				...(typeof body === 'string' && {
					'content-length': String(new TextEncoder().encode(body).length),
				}),
				...(headers as Record<string, string>),
			},
		});

	test('streams the raw body up with its type and length, and returns the API answer', async () => {
		const up = upstream(() =>
			Response.json(
				{ key: KEY, contentType: 'image/png', size: 5 },
				{ status: 200 },
			),
		);
		const response = await proxyMediaWrite(
			{
				request: put('/media/avatars', 'hello', {
					'content-type': 'image/png',
					cookie: 'sid=1',
					'x-api-key': 'k',
				}),
			},
			options(up.url, { headers: { 'x-client': 'web' } }),
		);
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			key: KEY,
			contentType: 'image/png',
			size: 5,
		});
		const seen = up.seen[0];
		expect(seen?.method).toBe('PUT');
		expect(seen?.path).toBe('/media/avatars');
		expect(seen?.body).toBe('hello');
		expect(seen?.headers.get('content-type')).toBe('image/png');
		expect(seen?.headers.get('content-length')).toBe('5');
		expect(seen?.headers.get('authorization')).toBe('Bearer session-token');
		expect(seen?.headers.get('x-client')).toBe('web');
		expect(seen?.headers.get('cookie')).toBeNull();
		expect(seen?.headers.get('x-api-key')).toBeNull();
	});

	test('the body is not buffered: the API sees the first chunk before the last is sent', async () => {
		let firstSeen: () => void = () => {};
		const seenFirst = new Promise<void>((resolve) => {
			firstSeen = resolve;
		});
		const server = Bun.serve({
			port: 0,
			idleTimeout: 0,
			async fetch(request) {
				const reader = (request.body as ReadableStream<Uint8Array>).getReader();
				await reader.read();
				firstSeen();
				while (!(await reader.read()).done);
				return Response.json({ key: KEY, contentType: 'image/png', size: 4 });
			},
		});
		servers.push(server);
		const up = { url: `http://localhost:${server.port}` };
		let finish: () => void = () => {};
		const body = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(new TextEncoder().encode('ab'));
				finish = () => {
					controller.enqueue(new TextEncoder().encode('cd'));
					controller.close();
				};
			},
		});
		const pending = proxyMediaWrite(
			{
				request: new Request('http://app.example/media/avatars', {
					method: 'PUT',
					body,
					duplex: 'half',
					headers: { 'content-type': 'image/png', 'content-length': '4' },
				} as RequestInit),
			},
			options(up.url),
		);
		await seenFirst;
		finish();
		expect((await pending).status).toBe(200);
	});

	test('a declared length over the kind limit is a 413 before the API is called', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{
				request: put('/media/avatars', 'x'.repeat(101), {
					'content-type': 'image/png',
					'content-length': '101',
				}),
			},
			options(up.url),
		);
		expect(response.status).toBe(413);
		// The API's own 413 is `{ error, limit }` (@softistx/alxia-media's write.spec pins it): same keys.
		expect(await response.json()).toEqual({ error: 'too_large', limit: 100 });
		expect(up.seen).toEqual([]);
	});

	test('a length at the limit goes through', async () => {
		const up = upstream(() => Response.json({ key: KEY }));
		const response = await proxyMediaWrite(
			{
				request: put('/media/avatars', 'x'.repeat(100), {
					'content-type': 'image/png',
				}),
			},
			options(up.url),
		);
		expect(response.status).toBe(200);
	});

	test('a Content-Length that is not a number is a 400', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{ request: put('/media/avatars', 'x', { 'content-length': '-1' }) },
			options(up.url),
		);
		expect(response.status).toBe(400);
		expect(await response.json()).toEqual({ error: 'size_mismatch' });
		expect(up.seen).toEqual([]);
	});

	const chunked = () =>
		new Request('http://app.example/media/avatars', {
			method: 'PUT',
			body: new ReadableStream<Uint8Array>({
				start(controller) {
					controller.enqueue(new TextEncoder().encode('chunked'));
					controller.close();
				},
			}),
			duplex: 'half',
			headers: { 'content-type': 'image/png' },
		} as RequestInit);

	test('a body with no declared length is a 411 length_required, and never reaches the API', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{ request: chunked() },
			options(up.url),
		);
		expect(response.status).toBe(411);
		expect(await response.json()).toEqual({ error: 'length_required' });
		expect(up.seen).toEqual([]);
	});

	test('allowUnsized lets it go on, for the API to cap', async () => {
		const up = upstream(
			() => new Response('{"error":"too_large"}', { status: 413 }),
		);
		const response = await proxyMediaWrite(
			{ request: chunked() },
			options(up.url, { allowUnsized: true }),
		);
		expect(response.status).toBe(413);
		expect(up.seen[0]?.body).toBe('chunked');
	});

	test.each([400, 403, 408, 413, 415, 422, 429, 503])(
		'passes a %d through',
		async (status) => {
			const up = upstream(
				() =>
					new Response('{"error":"x"}', {
						status,
						headers: { 'retry-after': '7' },
					}),
			);
			const response = await proxyMediaWrite(
				{
					request: put('/media/avatars', 'x', { 'content-type': 'image/png' }),
				},
				options(up.url),
			);
			expect(response.status).toBe(status);
			expect(response.headers.get('retry-after')).toBe('7');
		},
	);

	test('without a session it is a 401 and never reaches the API', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{ request: put('/media/avatars', 'x') },
			options(up.url, { getToken: () => undefined }),
		);
		expect(response.status).toBe(401);
		expect(up.seen).toEqual([]);
	});

	test('a cross-site write is a 403 and never reaches the API', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{
				request: put('/media/avatars', 'x', { origin: 'http://evil.example' }),
			},
			options(up.url),
		);
		expect(response.status).toBe(403);
		expect(up.seen).toEqual([]);
	});

	test('DELETE <kind>/<key> goes up with the bearer', async () => {
		const up = upstream(() => new Response(null, { status: 204 }));
		const response = await proxyMediaWrite(
			{ request: get(`/media/avatars/${KEY}`, { method: 'DELETE' }) },
			options(up.url),
		);
		expect(response.status).toBe(204);
		expect(up.seen[0]?.method).toBe('DELETE');
		expect(up.seen[0]?.path).toBe(`/media/avatars/${KEY}`);
		expect(up.seen[0]?.headers.get('authorization')).toBe(
			'Bearer session-token',
		);
	});

	test.each([
		['PUT with a key', 'PUT', `/media/avatars/${KEY}`],
		['DELETE without a key', 'DELETE', '/media/avatars'],
		['PUT to an unknown kind', 'PUT', '/media/nope'],
		['DELETE of a rendition', 'DELETE', `/media/avatars/${KEY}/thumb`],
	])('%s is a 404', async (_name, method, path) => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{
				request: get(path, {
					method,
					...(method === 'PUT' ? { body: 'x' } : {}),
				}),
			},
			options(up.url),
		);
		expect(response.status).toBe(404);
		expect(up.seen).toEqual([]);
	});

	test('GET is a 405', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{ request: get('/media/avatars') },
			options(up.url),
		);
		expect(response.status).toBe(405);
	});

	test('a headers function that throws is a 500, not a leak', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{ request: put('/media/avatars', 'x') },
			options(up.url, {
				headers: () => {
					throw new Error('boom');
				},
			}),
		);
		expect(response.status).toBe(500);
	});
});

describe('the proxy answers in the API shape', () => {
	test('every refusal is { error: <code> } and not cached', async () => {
		const up = upstream();
		const cases: Array<[Response, number, string]> = [
			[
				await proxyMediaRead(
					{ request: get(`/media/nope/${KEY}`) },
					options(up.url),
				),
				404,
				'not_found',
			],
			[
				await proxyMediaRead(
					{ request: get(`/media/avatars/${KEY}`, { method: 'POST' }) },
					options(up.url),
				),
				405,
				'method_not_allowed',
			],
			[
				await proxyMediaRead(
					{
						request: get(`/media/avatars/${KEY}`, {
							headers: { origin: 'http://evil.example' },
						}),
					},
					options(up.url),
				),
				403,
				'forbidden',
			],
			[
				await proxyMediaWrite(
					{ request: get('/media/avatars', { method: 'PUT', body: 'x' }) },
					options(up.url, { getToken: () => null }),
				),
				401,
				'unauthenticated',
			],
		];
		for (const [response, status, code] of cases) {
			expect(response.status).toBe(status);
			expect(await response.json()).toEqual({ error: code });
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
		expect(up.seen).toEqual([]);
	});

	test('a getToken that throws is a 500 proxy_misconfigured', async () => {
		const up = upstream();
		const failing = {
			getToken: () => {
				throw new Error('boom');
			},
		};
		const read = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`) },
			options(up.url, failing),
		);
		const write = await proxyMediaWrite(
			{ request: get('/media/avatars', { method: 'PUT', body: 'x' }) },
			options(up.url, failing),
		);
		for (const response of [read, write]) {
			expect(response.status).toBe(500);
			expect(((await response.json()) as { error: string }).error).toBe(
				'proxy_misconfigured',
			);
		}
		expect(up.seen).toEqual([]);
	});
});

describe('the response headers are an allowlist', () => {
	test('what the API adds beyond the list is dropped; the list comes through', async () => {
		const up = upstream(
			() =>
				new Response('x', {
					headers: {
						'content-type': 'image/png',
						etag: '"e"',
						'cache-control': 'private',
						vary: 'accept',
						'content-security-policy': "sandbox; default-src 'none'",
						'cross-origin-resource-policy': 'same-origin',
						'x-content-type-options': 'nosniff',
						'www-authenticate': 'Bearer',
						'alt-svc': 'h3=":443"',
						'access-control-allow-origin': '*',
						'access-control-allow-credentials': 'true',
						server: 'internal',
						link: '<http://api.internal/>; rel=preload',
						'content-location': 'http://api.internal/x',
						'set-cookie': 'a=b',
					},
				}),
		);
		const response = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`) },
			options(up.url),
		);
		for (const name of [
			'www-authenticate',
			'alt-svc',
			'access-control-allow-origin',
			'access-control-allow-credentials',
			'server',
			'link',
			'content-location',
			'set-cookie',
		]) {
			expect(response.headers.get(name)).toBeNull();
		}
		for (const [name, value] of [
			['content-type', 'image/png'],
			['etag', '"e"'],
			['cache-control', 'private'],
			['vary', 'accept'],
			['x-content-type-options', 'nosniff'],
			['cross-origin-resource-policy', 'same-origin'],
		] as const) {
			expect(response.headers.get(name)).toBe(value);
		}
		expect(response.headers.get('content-security-policy')).toBe(
			"sandbox; default-src 'none'",
		);
	});

	test('an upstream content-encoding is removed with the length it no longer matches', async () => {
		const fake = (): Promise<Response> =>
			Promise.resolve(
				new Response('decoded', {
					headers: {
						'content-encoding': 'gzip',
						'content-length': '3',
						'content-type': 'image/png',
					},
				}),
			);
		const response = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`) },
			options('http://api.example', { fetch: fake }),
		);
		expect(response.headers.get('content-encoding')).toBeNull();
		expect(response.headers.get('content-length')).toBeNull();
		expect(await response.text()).toBe('decoded');
	});
});

describe('the header deadline', () => {
	test('an API that sends no headers in time is a 504 unavailable, and the upstream is aborted', async () => {
		let aborted = false;
		const slow = (request: Request): Promise<Response> =>
			new Promise((_, reject) => {
				request.signal.addEventListener('abort', () => {
					aborted = true;
					reject(new Error('aborted'));
				});
			});
		const response = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`) },
			options('http://api.example', { fetch: slow, timeout: 30 }),
		);
		expect(response.status).toBe(504);
		expect(await response.json()).toEqual({ error: 'unavailable' });
		expect(aborted).toBe(true);
	});

	test('the timer stops when the headers arrive: a body slower than the timeout still streams', async () => {
		const up = upstream(
			() =>
				new Response(
					new ReadableStream<Uint8Array>({
						async start(controller) {
							controller.enqueue(new TextEncoder().encode('a'));
							await Bun.sleep(150);
							controller.enqueue(new TextEncoder().encode('b'));
							controller.close();
						},
					}),
				),
		);
		const response = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`) },
			options(up.url, { timeout: 40 }),
		);
		expect(response.status).toBe(200);
		expect(await response.text()).toBe('ab');
	});

	test('a request that fails before the deadline clears the timer (no late abort)', async () => {
		const timers: Array<ReturnType<typeof setTimeout>> = [];
		const cleared: unknown[] = [];
		const realSet = globalThis.setTimeout;
		const realClear = globalThis.clearTimeout;
		globalThis.setTimeout = ((fn: () => void, ms?: number) => {
			const id = realSet(fn, ms);
			if (ms === 12_345) timers.push(id);
			return id;
		}) as unknown as typeof setTimeout;
		globalThis.clearTimeout = ((id: ReturnType<typeof setTimeout>) => {
			cleared.push(id);
			realClear(id);
		}) as unknown as typeof clearTimeout;
		try {
			const up = upstream();
			await proxyMediaRead(
				{ request: get(`/media/avatars/${KEY}`) },
				options(up.url, { timeout: 12_345 }),
			);
		} finally {
			globalThis.setTimeout = realSet;
			globalThis.clearTimeout = realClear;
		}
		expect(timers.length).toBe(1);
		expect(cleared).toContain(timers[0]);
	});
});

describe('a client that leaves', () => {
	test('aborting during a download aborts the upstream', async () => {
		let upstreamAborted = false;
		const up = upstream(
			(request) =>
				new Response(
					new ReadableStream<Uint8Array>({
						start(controller) {
							controller.enqueue(new TextEncoder().encode('first'));
							request.signal.addEventListener('abort', () => {
								upstreamAborted = true;
							});
						},
					}),
				),
		);
		const client = new AbortController();
		const response = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`, { signal: client.signal }) },
			options(up.url),
		);
		const reader = (response.body as ReadableStream<Uint8Array>).getReader();
		await reader.read();
		client.abort();
		for (let i = 0; i < 50 && !upstreamAborted; i++) await Bun.sleep(10);
		expect(upstreamAborted).toBe(true);
	});

	test('aborting during an upload aborts the upstream', async () => {
		let upstreamAborted = false;
		// The API is still reading the body: it has not answered, and never does.
		const stuck = (request: Request): Promise<Response> =>
			new Promise((_, reject) => {
				request.signal.addEventListener('abort', () => {
					upstreamAborted = true;
					reject(new Error('aborted'));
				});
			});
		const client = new AbortController();
		const body = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(new TextEncoder().encode('part'));
			},
		});
		const pending = proxyMediaWrite(
			{
				request: new Request('http://app.example/media/avatars', {
					method: 'PUT',
					body,
					duplex: 'half',
					signal: client.signal,
					headers: { 'content-type': 'image/png', 'content-length': '50' },
				} as RequestInit),
			},
			options('http://api.example', { fetch: stuck }),
		);
		await Bun.sleep(20);
		expect(upstreamAborted).toBe(false);
		client.abort();
		const response = await pending;
		expect(upstreamAborted).toBe(true);
		expect(response.status).toBe(502);
	});

	test('an already aborted request is a 502 unavailable', async () => {
		const up = upstream();
		const client = new AbortController();
		client.abort();
		const response = await proxyMediaRead(
			{ request: get(`/media/avatars/${KEY}`, { signal: client.signal }) },
			options(up.url),
		);
		expect(response.status).toBe(502);
		expect(await response.json()).toEqual({ error: 'unavailable' });
	});
});

describe('the timeout option is validated', () => {
	test('Infinity sets no timer and the body streams', async () => {
		const up = upstream();
		const realSet = globalThis.setTimeout;
		let timers = 0;
		globalThis.setTimeout = ((fn: () => void, ms?: number) => {
			if (ms === Number.POSITIVE_INFINITY || (ms ?? 0) > 2_147_483_647)
				timers++;
			return realSet(fn, ms);
		}) as unknown as typeof setTimeout;
		try {
			const response = await proxyMediaRead(
				{ request: get(`/media/avatars/${KEY}`) },
				options(up.url, { timeout: Number.POSITIVE_INFINITY }),
			);
			expect(response.status).toBe(200);
			expect(await response.text()).toBe('bytes');
		} finally {
			globalThis.setTimeout = realSet;
		}
		expect(timers).toBe(0);
	});

	test.each([0, -1, Number.NaN, 2_147_483_648])(
		'timeout %p is a 500 proxy_misconfigured and the API is not called',
		async (timeout) => {
			const up = upstream();
			const response = await proxyMediaRead(
				{ request: get(`/media/avatars/${KEY}`) },
				options(up.url, { timeout }),
			);
			expect(response.status).toBe(500);
			expect(((await response.json()) as { error: string }).error).toBe(
				'proxy_misconfigured',
			);
			expect(up.seen).toEqual([]);
		},
	);
});
