import { afterEach, describe, expect, test } from 'bun:test';
import {
	type MediaProxyOptions,
	proxyMediaRead,
	proxyMediaWrite,
} from './index';

const KEY = '0f8fad5b-d9cb-469f-a165-70867728950e';

let servers: Array<ReturnType<typeof Bun.serve>> = [];
afterEach(async () => {
	for (const s of servers) await s.stop(true);
	servers = [];
});

/** A fake API recording the URL and headers it got, answering with `handler`. */
function upstream(
	handler: (request: Request) => Response = () =>
		new Response('bytes', { headers: { 'content-type': 'image/png' } }),
) {
	const seen: Array<{ url: string; headers: Headers }> = [];
	const server = Bun.serve({
		port: 0,
		fetch(request) {
			seen.push({ url: request.url, headers: request.headers });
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
	kinds: { avatar: { maxBytes: 100 } },
	getToken: () => 'session-token',
	...extra,
});

const put = (path: string, headers: Record<string, string> = {}) =>
	new Request(`http://app.example${path}`, {
		method: 'PUT',
		body: 'hello',
		headers: { 'content-length': '5', ...headers },
	});

const search = (url: string | undefined) => new URL(url ?? '').search;

describe('forwardQuery', () => {
	test('regression (0.53.0): the query of a PUT never reached the API', async () => {
		const up = upstream(() => Response.json({ key: KEY }));
		await proxyMediaWrite(
			{ request: put('/media/avatar?x=10&y=20&size=256') },
			options(up.url, { forwardQuery: ['x', 'y', 'size'] }),
		);
		expect(search(up.seen[0]?.url)).toBe('?x=10&y=20&size=256');
	});

	test('off by default: nothing is forwarded', async () => {
		const up = upstream(() => Response.json({ key: KEY }));
		await proxyMediaWrite(
			{ request: put('/media/avatar?x=10') },
			options(up.url),
		);
		expect(search(up.seen[0]?.url)).toBe('');
	});

	test('an allowlist drops the other names and keeps repeated ones', async () => {
		const up = upstream(() => Response.json({ key: KEY }));
		await proxyMediaWrite(
			{ request: put('/media/avatar?x=1&secret=s&x=2') },
			options(up.url, { forwardQuery: ['x'] }),
		);
		expect(search(up.seen[0]?.url)).toBe('?x=1&x=2');
	});

	test('true forwards every parameter, on a read too, and encoding survives', async () => {
		const up = upstream();
		await proxyMediaRead(
			{
				request: new Request(
					`http://app.example/media/avatar/${KEY}?a=b%20c&d=%26`,
				),
			},
			options(up.url, { forwardQuery: true }),
		);
		expect(new URL(up.seen[0]?.url ?? '').searchParams.get('a')).toBe('b c');
		expect(new URL(up.seen[0]?.url ?? '').searchParams.get('d')).toBe('&');
	});
});

describe('requireHeaders', () => {
	const required = { 'x-example-client': 'example-ui' };

	test('a write without the header is a 403 header_required, the API not called', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, { requireHeaders: required }),
		);
		expect(response.status).toBe(403);
		expect(await response.json()).toEqual({ error: 'header_required' });
		expect(up.seen).toHaveLength(0);
	});

	test('a wrong value is refused, the right one goes through (name without case)', async () => {
		const up = upstream(() => Response.json({ key: KEY }));
		const wrong = await proxyMediaWrite(
			{ request: put('/media/avatar', { 'X-Example-Client': 'other' }) },
			options(up.url, { requireHeaders: required }),
		);
		expect(wrong.status).toBe(403);
		const right = await proxyMediaWrite(
			{ request: put('/media/avatar', { 'X-Example-Client': 'example-ui' }) },
			options(up.url, { requireHeaders: required }),
		);
		expect(right.status).toBe(200);
		expect(up.seen).toHaveLength(1);
	});

	test('DELETE is checked, a read is not', async () => {
		const up = upstream();
		const del = await proxyMediaWrite(
			{
				request: new Request(`http://app.example/media/avatar/${KEY}`, {
					method: 'DELETE',
				}),
			},
			options(up.url, { requireHeaders: required }),
		);
		expect(del.status).toBe(403);
		const read = await proxyMediaRead(
			{ request: new Request(`http://app.example/media/avatar/${KEY}`) },
			options(up.url, { requireHeaders: required }),
		);
		expect(read.status).toBe(200);
	});
});

describe('onRefusal', () => {
	test("words the proxy's own refusal, with its source and code", async () => {
		const up = upstream();
		const seen: unknown[] = [];
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, {
				getToken: () => null,
				onRefusal: (refusal, request) => {
					seen.push([refusal.source, refusal.code, request.method]);
					return { ok: false, error: 'Please sign in' };
				},
			}),
		);
		expect(seen).toEqual([['proxy', 'unauthenticated', 'PUT']]);
		expect(response.status).toBe(401);
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(await response.json()).toEqual({
			ok: false,
			error: 'Please sign in',
		});
		expect(up.seen).toHaveLength(0);
	});

	test("receives the API's status and errors[] body", async () => {
		const up = upstream(() =>
			Response.json(
				{ errors: [{ code: 'unsupported_type', message: 'no' }] },
				{ status: 415 },
			),
		);
		let got: unknown;
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, {
				onRefusal: (refusal) => {
					got = refusal;
					return new Response('custom', { status: 418 });
				},
			}),
		);
		expect(got).toMatchObject({
			status: 415,
			source: 'api',
			code: 'unsupported_type',
			body: { errors: [{ code: 'unsupported_type', message: 'no' }] },
		});
		expect(response.status).toBe(418);
		expect(await response.text()).toBe('custom');
	});

	test('returning nothing keeps the API answer as it was', async () => {
		const up = upstream(() =>
			Response.json({ error: 'too_large' }, { status: 413 }),
		);
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, { onRefusal: () => undefined }),
		);
		expect(response.status).toBe(413);
		expect(await response.json()).toEqual({ error: 'too_large' });
	});

	test('it also words a read refusal; a 304 and a 200 are not refusals', async () => {
		const up = upstream(() => new Response(null, { status: 404 }));
		let calls = 0;
		const response = await proxyMediaRead(
			{ request: new Request(`http://app.example/media/avatar/${KEY}`) },
			options(up.url, {
				onRefusal: () => {
					calls++;
					return { gone: true };
				},
			}),
		);
		expect(await response.json()).toEqual({ gone: true });
		const ok = upstream();
		await proxyMediaRead(
			{ request: new Request(`http://app.example/media/avatar/${KEY}`) },
			options(ok.url, {
				onRefusal: () => {
					calls++;
				},
			}),
		);
		expect(calls).toBe(1);
	});

	test('a hook that throws is a 500 proxy_misconfigured', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, {
				getToken: () => null,
				onRefusal: () => {
					throw new Error('boom');
				},
			}),
		);
		expect(response.status).toBe(500);
		expect(((await response.json()) as { error: string }).error).toBe(
			'proxy_misconfigured',
		);
	});
});

describe('onSuccess', () => {
	test('shapes the API answer of a write, keeping its status', async () => {
		const up = upstream(() =>
			Response.json({ key: KEY, contentType: 'image/png', size: 5 }),
		);
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, {
				onSuccess: ({ body }) => ({
					ok: true,
					key: (body as { key: string }).key,
				}),
			}),
		);
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ ok: true, key: KEY });
	});

	test('a read streams untouched, the hook never called', async () => {
		const up = upstream();
		let called = false;
		const response = await proxyMediaRead(
			{ request: new Request(`http://app.example/media/avatar/${KEY}`) },
			options(up.url, {
				onSuccess: () => {
					called = true;
				},
			}),
		);
		expect(await response.text()).toBe('bytes');
		expect(called).toBe(false);
	});
});

describe('hooks: edge cases', () => {
	const del = () =>
		new Request(`http://app.example/media/avatar/${KEY}`, { method: 'DELETE' });

	test('onSuccess on a 204 DELETE: data is sent as a 200 JSON', async () => {
		const up = upstream(() => new Response(null, { status: 204 }));
		const response = await proxyMediaWrite(
			{ request: del() },
			options(up.url, { onSuccess: () => ({ ok: true }) }),
		);
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ ok: true });
	});

	test('onSuccess returning nothing keeps the 204', async () => {
		const up = upstream(() => new Response(null, { status: 204 }));
		const response = await proxyMediaWrite(
			{ request: del() },
			options(up.url, { onSuccess: () => undefined }),
		);
		expect(response.status).toBe(204);
	});

	test('onSuccess that throws is a 500 proxy_misconfigured', async () => {
		const up = upstream(() => Response.json({ key: KEY }));
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, {
				onSuccess: () => {
					throw new Error('boom');
				},
			}),
		);
		expect(response.status).toBe(500);
		expect(((await response.json()) as { message: string }).message).toContain(
			'onSuccess',
		);
	});

	test('a non-JSON refusal replaced by hook data', async () => {
		const up = upstream(
			() =>
				new Response('<html>bad gateway</html>', {
					status: 502,
					headers: { 'content-type': 'text/html' },
				}),
		);
		let body: unknown = 'unset';
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, {
				onRefusal: (refusal) => {
					body = refusal.body;
					return { ok: false };
				},
			}),
		);
		expect(body).toBeUndefined();
		expect(response.status).toBe(502);
		expect(await response.json()).toEqual({ ok: false });
	});

	const big = 'x'.repeat(70_000);
	const bigJson = JSON.stringify({ error: 'too_large', pad: big });

	test('a body declared over 64 KiB: the hook gets no body, the default goes through whole', async () => {
		const up = upstream(
			() =>
				new Response(bigJson, {
					status: 413,
					headers: { 'content-type': 'application/json' },
				}),
		);
		let body: unknown = 'unset';
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, {
				onRefusal: (refusal) => {
					body = refusal.body;
				},
			}),
		);
		expect(body).toBeUndefined();
		expect(await response.text()).toBe(bigJson);
	});

	test('a chunked body over 64 KiB is capped while streaming and re-emitted whole', async () => {
		const chunked = () => {
			const parts = [bigJson.slice(0, 40_000), bigJson.slice(40_000)];
			return new Response(
				new ReadableStream({
					async start(controller) {
						for (const part of parts) {
							controller.enqueue(new TextEncoder().encode(part));
							await Bun.sleep(5);
						}
						controller.close();
					},
				}),
				{ status: 500, headers: { 'content-type': 'application/json' } },
			);
		};
		const up = upstream(chunked);
		let body: unknown = 'unset';
		const kept = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, {
				onRefusal: (refusal) => {
					body = refusal.body;
				},
			}),
		);
		expect(body).toBeUndefined();
		expect(await kept.text()).toBe(bigJson);
		const replaced = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, { onRefusal: () => ({ ok: false }) }),
		);
		expect(await replaced.json()).toEqual({ ok: false });
	});

	test('forwardQuery with a list on a read drops the other names', async () => {
		const up = upstream();
		await proxyMediaRead(
			{
				request: new Request(`http://app.example/media/avatar/${KEY}?x=1&y=2`),
			},
			options(up.url, { forwardQuery: ['x'] }),
		);
		expect(search(up.seen[0]?.url)).toBe('?x=1');
	});

	test('a requireHeaders name no request can hold is a 500 proxy_misconfigured', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, { requireHeaders: { 'bad name': 'v' } }),
		);
		expect(response.status).toBe(500);
		expect(((await response.json()) as { error: string }).error).toBe(
			'proxy_misconfigured',
		);
		expect(up.seen).toHaveLength(0);
	});

	test('forwardQuery: false is a type error', () => {
		// @ts-expect-error `forwardQuery` takes a list of names or `true`
		const bad: MediaProxyOptions = options('http://x', { forwardQuery: false });
		expect(bad).toBeDefined();
	});
});

describe('hooks: the upstream stream', () => {
	test('a hook that replaces an answer over the cap cancels the upstream stream', async () => {
		let cancelled = false;
		const chunk = new TextEncoder().encode(
			JSON.stringify({ error: 'x', pad: 'y'.repeat(40_000) }),
		);
		const fetch = async () =>
			new Response(
				new ReadableStream<Uint8Array>({
					start(controller) {
						controller.enqueue(chunk);
						controller.enqueue(chunk);
					},
					pull() {},
					cancel() {
						cancelled = true;
					},
				}),
				{ status: 500, headers: { 'content-type': 'application/json' } },
			);
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options('http://unused.example', {
				fetch,
				onRefusal: () => ({ ok: false }),
			}),
		);
		expect(await response.json()).toEqual({ ok: false });
		expect(cancelled).toBe(true);
	});
});

describe('anonymous writes', () => {
	const grant = {
		anonymous: true,
		headers: (request: Request) => ({
			'x-upload-grant': request.headers.get('x-upload-grant'),
		}),
	} satisfies Partial<MediaProxyOptions>;
	const noToken = () => null;

	test('no token: a PUT is relayed without Authorization, the app headers kept', async () => {
		const up = upstream(() => Response.json({ key: KEY }));
		const response = await proxyMediaWrite(
			{
				request: put('/media/avatar', {
					authorization: 'Bearer from-browser',
					cookie: 'sid=1',
					'x-upload-grant': 'grant',
				}),
			},
			options(up.url, { ...grant, getToken: noToken }),
		);
		expect(response.status).toBe(200);
		expect(up.seen).toHaveLength(1);
		const headers = up.seen[0]?.headers;
		expect(headers?.get('authorization')).toBeNull();
		expect(headers?.get('cookie')).toBeNull();
		expect(headers?.get('x-upload-grant')).toBe('grant');
		expect(headers?.get('content-length')).toBe('5');
	});

	test('no token: a DELETE is relayed without Authorization', async () => {
		const up = upstream(() => new Response(null, { status: 204 }));
		const response = await proxyMediaWrite(
			{
				request: new Request(`http://app.example/media/avatar/${KEY}`, {
					method: 'DELETE',
				}),
			},
			options(up.url, { anonymous: true, getToken: noToken }),
		);
		expect(response.status).toBe(204);
		expect(up.seen[0]?.headers.get('authorization')).toBeNull();
	});

	test('a token is still sent', async () => {
		const up = upstream(() => Response.json({ key: KEY }));
		await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, { anonymous: true }),
		);
		expect(up.seen[0]?.headers.get('authorization')).toBe(
			'Bearer session-token',
		);
	});

	test('anonymous: false refuses a write with no token', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, { anonymous: false, getToken: noToken }),
		);
		expect(response.status).toBe(401);
		expect(up.seen).toHaveLength(0);
	});

	const refused: Array<[string, Record<string, string>, number, string]> = [
		[
			'a cross-origin request',
			{ origin: 'http://evil.example' },
			403,
			'forbidden',
		],
		['a missing required header', {}, 403, 'header_required'],
		[
			'an upload over maxBytes',
			{ 'x-example-client': 'ui', 'content-length': '101' },
			413,
			'too_large',
		],
	];
	test.each(refused)(
		'%s is still refused',
		async (_, headers, status, code) => {
			const up = upstream();
			const response = await proxyMediaWrite(
				{ request: put('/media/avatar', headers) },
				options(up.url, {
					anonymous: true,
					getToken: noToken,
					requireHeaders: { 'x-example-client': 'ui' },
				}),
			);
			expect(response.status).toBe(status);
			expect(await response.json()).toMatchObject({ error: code });
			expect(up.seen).toHaveLength(0);
		},
	);

	test('a kind not listed is still a 404', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{ request: put('/media/other') },
			options(up.url, { anonymous: true, getToken: noToken }),
		);
		expect(response.status).toBe(404);
		expect(up.seen).toHaveLength(0);
	});

	test('the timeout still applies', async () => {
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options('http://unused.example', {
				anonymous: true,
				getToken: noToken,
				timeout: 10,
				fetch: (request) =>
					new Promise<Response>((_, reject) => {
						request.signal.addEventListener('abort', () =>
							reject(new Error('aborted')),
						);
					}),
			}),
		);
		expect(response.status).toBe(504);
	});

	test('a getToken that throws is not anonymous', async () => {
		const up = upstream();
		const response = await proxyMediaWrite(
			{ request: put('/media/avatar') },
			options(up.url, {
				anonymous: true,
				getToken: () => {
					throw new Error('broken');
				},
			}),
		);
		expect(response.status).toBe(500);
		expect(up.seen).toHaveLength(0);
	});
});
