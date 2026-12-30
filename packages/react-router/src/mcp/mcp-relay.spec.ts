import { afterEach, describe, expect, test } from 'bun:test';
import {
	alxia,
	MCP_RELAY_PATHS,
	requireProxySecret,
	trustProxy,
} from '@softistx/alxia';
import { mcpRelay } from './index';

const secret = { header: 'x-app-proxy-secret', value: 'k3y-0f-sixteen+chars' };

interface Seen {
	method: string;
	path: string;
	headers: Headers;
	body: string;
}

let servers: Array<ReturnType<typeof Bun.serve>> = [];
afterEach(async () => {
	for (const server of servers) await server.stop(true);
	servers = [];
});

/** A fake API recording what it got, answering with `answer`. */
function api(answer?: (request: Request) => Response | Promise<Response>) {
	const seen: Seen[] = [];
	const server = Bun.serve({
		port: 0,
		idleTimeout: 0,
		async fetch(request) {
			if (answer !== undefined) return answer(request);
			seen.push({
				method: request.method,
				path: new URL(request.url).pathname,
				headers: request.headers,
				body: await request.text(),
			});
			return new Response('{"ok":true}', {
				headers: { 'content-type': 'application/json' },
			});
		},
	});
	servers.push(server);
	return { url: `http://localhost:${server.port}`, seen };
}

const peer = (address: string) =>
	({ requestIP: () => ({ address }) }) as unknown as Bun.Server<unknown>;

/** The BFF: the relay first, then a page of its own at `/oauth/consent` and `/`. */
function bff(url: string, options: { timeout?: number } = {}) {
	return mcpRelay({ api: url, secret, ...options })(
		alxia({ proxy: trustProxy({ trusted: ['10.0.0.0/8'] }) }),
	)
		.get('/oauth/consent', (ctx) => ctx.reply(200, 'consent page'))
		.get('/', (ctx) => ctx.reply(200, 'home'));
}

const ask = (
	app: ReturnType<typeof bff>,
	path: string,
	init: RequestInit = {},
	from = '10.0.0.1',
) => app.fetch(new Request(`http://app.example${path}`, init), peer(from));

const RELAYED = [
	['POST', '/mcp'],
	['GET', '/.well-known/oauth-authorization-server'],
	['GET', '/.well-known/oauth-protected-resource/mcp'],
	['GET', '/oauth/authorize?client_id=c'],
	['POST', '/oauth/token'],
	['POST', '/oauth/register'],
	['POST', '/oauth/revoke'],
] as const;

describe('the relayed paths', () => {
	test('each goes to the API with its method, path and query', async () => {
		const up = api();
		const app = bff(up.url);
		for (const [method, path] of RELAYED) {
			const response = await ask(app, path, { method });
			expect(response.status).toBe(200);
		}
		expect(up.seen.map((s) => [s.method, s.path])).toEqual(
			RELAYED.map(([method, path]) => [method, path.replace(/\?.*/, '')]),
		);
	});

	test('they are MCP_RELAY_PATHS of @softistx/alxia, the list the API guards', () => {
		expect(RELAYED.map(([, path]) => path.replace(/\?.*/, '')).sort()).toEqual(
			[...MCP_RELAY_PATHS].sort(),
		);
	});

	test('the API guarded by requireProxySecret accepts what the relay sends, and nothing sent around it', async () => {
		const guarded = alxia()
			.use(requireProxySecret({ paths: MCP_RELAY_PATHS, secret }))
			.all('/*', (ctx) => ctx.reply(200, 'api'));
		const server = Bun.serve({ port: 0, fetch: (r) => guarded.fetch(r) });
		servers.push(server);
		const url = `http://localhost:${server.port}`;
		const app = bff(url);
		for (const [method, path] of RELAYED) {
			expect((await ask(app, path, { method })).status).toBe(200);
		}
		expect((await fetch(`${url}/mcp`, { method: 'POST' })).status).toBe(403);
	});

	test('/oauth/consent and every other path are the app, not the API', async () => {
		const up = api();
		const app = bff(up.url);
		expect(await (await ask(app, '/oauth/consent')).text()).toBe(
			'consent page',
		);
		expect(await (await ask(app, '/')).text()).toBe('home');
		for (const path of [
			'/mcp/',
			'/mcp/x',
			'/oauth',
			'/oauth/other',
			'/graphql',
		]) {
			expect((await ask(app, path)).status).toBe(404);
		}
		expect(up.seen).toEqual([]);
	});
});

describe('the request', () => {
	test('Authorization, Origin and the body go unchanged', async () => {
		const up = api();
		await ask(bff(up.url), '/mcp', {
			method: 'POST',
			headers: {
				authorization: 'Bearer client-token',
				origin: 'https://x.example',
			},
			body: '{"jsonrpc":"2.0"}',
		});
		const [seen] = up.seen;
		expect(seen?.headers.get('authorization')).toBe('Bearer client-token');
		expect(seen?.headers.get('origin')).toBe('https://x.example');
		expect(seen?.body).toBe('{"jsonrpc":"2.0"}');
	});

	test('the Cookie is stripped and no session Bearer is added', async () => {
		const up = api();
		await ask(bff(up.url), '/mcp', {
			method: 'POST',
			headers: { cookie: 'session=signed-session-value; other=1' },
			body: '{}',
		});
		const [seen] = up.seen;
		expect(seen?.headers.get('cookie')).toBeNull();
		expect(seen?.headers.get('authorization')).toBeNull();
		expect(JSON.stringify([...(seen?.headers ?? [])])).not.toContain(
			'signed-session-value',
		);
	});

	test('X-Forwarded-For is the resolved client address, never appended to a client copy', async () => {
		const up = api();
		const app = bff(up.url);
		// A trusted proxy says who the client is: that address, alone.
		await ask(
			app,
			'/mcp',
			{
				method: 'POST',
				headers: { 'x-forwarded-for': '203.0.113.9' },
				body: '{}',
			},
			'10.0.0.1',
		);
		// An untrusted peer's claim is ignored: its own address, alone.
		await ask(
			app,
			'/mcp',
			{
				method: 'POST',
				headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' },
				body: '{}',
			},
			'198.51.100.4',
		);
		expect(up.seen.map((s) => s.headers.get('x-forwarded-for'))).toEqual([
			'203.0.113.9',
			'198.51.100.4',
		]);
	});

	test('Forwarded and X-Real-IP from the client are dropped', async () => {
		const up = api();
		await ask(bff(up.url), '/mcp', {
			method: 'POST',
			headers: { forwarded: 'for=1.2.3.4', 'x-real-ip': '1.2.3.4' },
			body: '{}',
		});
		expect(up.seen[0]?.headers.get('forwarded')).toBeNull();
		expect(up.seen[0]?.headers.get('x-real-ip')).toBeNull();
	});

	test('the secret header is set, over a copy the client sent', async () => {
		const up = api();
		await ask(bff(up.url), '/oauth/token', {
			method: 'POST',
			headers: { [secret.header]: 'client-chosen-value' },
			body: 'grant_type=authorization_code',
		});
		expect(up.seen[0]?.headers.get(secret.header)).toBe(secret.value);
	});
});

describe('the body limits', () => {
	const post = (app: ReturnType<typeof bff>, path: string, size: number) =>
		ask(app, path, { method: 'POST', body: 'x'.repeat(size) });

	test('256 KiB on /mcp: the limit passes, one byte above is a 413', async () => {
		const up = api();
		const app = bff(up.url);
		expect((await post(app, '/mcp', 256 * 1024)).status).toBe(200);
		expect((await post(app, '/mcp', 256 * 1024 + 1)).status).toBe(413);
	});

	test('64 KiB on /oauth/*', async () => {
		const up = api();
		const app = bff(up.url);
		for (const name of ['token', 'register', 'revoke']) {
			expect((await post(app, `/oauth/${name}`, 64 * 1024)).status).toBe(200);
			expect((await post(app, `/oauth/${name}`, 64 * 1024 + 1)).status).toBe(
				413,
			);
		}
	});
});

describe('the response', () => {
	test('status, WWW-Authenticate and Retry-After pass through (401, 429)', async () => {
		const challenge =
			'Bearer resource_metadata="https://app.example/.well-known/oauth-protected-resource/mcp"';
		const up = api((request) =>
			new URL(request.url).pathname === '/mcp'
				? new Response('{}', {
						status: 401,
						headers: { 'www-authenticate': challenge },
					})
				: new Response('{}', { status: 429, headers: { 'retry-after': '17' } }),
		);
		const app = bff(up.url);
		const unauthorized = await ask(app, '/mcp', { method: 'POST', body: '{}' });
		expect(unauthorized.status).toBe(401);
		expect(unauthorized.headers.get('www-authenticate')).toBe(challenge);
		const limited = await ask(app, '/oauth/token', {
			method: 'POST',
			body: 'x',
		});
		expect(limited.status).toBe(429);
		expect(limited.headers.get('retry-after')).toBe('17');
	});

	test('a redirect keeps its Location as the API wrote it', async () => {
		const up = api(
			() =>
				new Response(null, {
					status: 302,
					headers: { location: 'https://app.example/oauth/consent?x=1' },
				}),
		);
		const response = await ask(bff(up.url), '/oauth/authorize?client_id=c');
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe(
			'https://app.example/oauth/consent?x=1',
		);
	});

	test('Set-Cookie is stripped; the CSP and nosniff are set, and only the relay sets them', async () => {
		const headers = new Headers({ 'content-security-policy': 'script-src *' });
		headers.append('set-cookie', 'a=1; Path=/');
		headers.append('set-cookie', 'b=2; Path=/');
		const up = api(() => new Response('{}', { headers }));
		const app = bff(up.url);
		const relayed = await ask(app, '/mcp', { method: 'POST', body: '{}' });
		expect(relayed.headers.get('set-cookie')).toBeNull();
		expect(relayed.headers.get('content-security-policy')).toBe(
			"default-src 'none'; frame-ancestors 'none'",
		);
		expect(relayed.headers.get('x-content-type-options')).toBe('nosniff');
		// The app's own page gets no page CSP from the relay.
		const page = await ask(app, '/');
		expect(page.headers.get('content-security-policy')).toBeNull();
	});

	test('an SSE body is streamed: the first event arrives before the last is sent', async () => {
		let release = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const encoder = new TextEncoder();
		const up = api(
			() =>
				new Response(
					new ReadableStream({
						async start(controller) {
							controller.enqueue(encoder.encode('data: one\n\n'));
							await gate;
							controller.enqueue(encoder.encode('data: two\n\n'));
							controller.close();
						},
					}),
					{ headers: { 'content-type': 'text/event-stream' } },
				),
		);
		const response = await ask(bff(up.url), '/mcp', {
			method: 'POST',
			body: '{}',
		});
		expect(response.headers.get('content-type')).toBe('text/event-stream');
		const reader = (response.body as ReadableStream<Uint8Array>).getReader();
		const first = await reader.read();
		expect(new TextDecoder().decode(first.value)).toBe('data: one\n\n');
		release();
		const second = await reader.read();
		expect(new TextDecoder().decode(second.value)).toBe('data: two\n\n');
	});

	test('past the timeout to the response headers, a 504', async () => {
		const up = api(async () => {
			await Bun.sleep(300);
			return new Response('late');
		});
		const response = await ask(bff(up.url, { timeout: 50 }), '/mcp', {
			method: 'POST',
			body: '{}',
		});
		expect(response.status).toBe(504);
	});
});

describe('the options', () => {
	test('a timeout that is not a positive number is refused when declared', () => {
		expect(() => bff('http://localhost:1', { timeout: 0 })).toThrow(TypeError);
	});

	test('an api that is not an http(s) URL is refused when declared', () => {
		expect(() => mcpRelay({ api: 'ftp://x', secret })).toThrow(TypeError);
	});
});

describe('the request binding cookie', () => {
	const answering = (location: string | null, status = 302) =>
		api(
			() =>
				new Response(null, {
					status,
					headers: location === null ? {} : { location },
				}),
		);
	const authorize = (app: ReturnType<typeof bff>, headers: HeadersInit = {}) =>
		ask(app, '/oauth/authorize?client_id=c', { redirect: 'manual', headers });

	test('a redirect to the app’s consent page sets the cookie naming the request', async () => {
		const up = answering('/oauth/consent?request_id=r-1');
		const response = await authorize(bff(up.url));
		const cookie = response.headers.get('set-cookie') ?? '';
		expect(cookie).toContain('alxia_oauth_request=r-1');
		for (const part of ['HttpOnly', 'SameSite=Lax', 'Path=/']) {
			expect(cookie).toContain(part);
		}
		expect(cookie).not.toContain('Secure');
		expect(response.headers.get('location')).toBe(
			'/oauth/consent?request_id=r-1',
		);
	});

	test('an absolute location on the app’s own origin counts; over HTTPS the cookie is __Host- and Secure', async () => {
		const up = answering('https://app.example/oauth/consent?request_id=r1');
		const app = mcpRelay({
			api: up.url,
			secret,
			consent: { origin: 'https://app.example' },
		})(alxia({ proxy: trustProxy({ trusted: ['10.0.0.0/8'] }) }));
		const cookie =
			(await authorize(app as never)).headers.get('set-cookie') ?? '';
		expect(cookie).toContain('__Host-alxia_oauth_request=r1');
		expect(cookie).toContain('Secure');
	});

	test('behind a TLS-ending proxy the forwarded scheme decides: __Host- and Secure, no origin given', async () => {
		const up = answering('/oauth/consent?request_id=r1');
		const app = bff(up.url);
		const cookie =
			(await authorize(app, { 'x-forwarded-proto': 'https' })).headers.get(
				'set-cookie',
			) ?? '';
		expect(cookie).toContain('__Host-alxia_oauth_request=r1');
		expect(cookie).toContain('Secure');
	});

	test('a foreign origin sets none, even on /oauth/consent', async () => {
		for (const location of [
			'https://evil.example/oauth/consent?request_id=r1',
			'//evil.example/oauth/consent?request_id=r1',
		]) {
			const response = await authorize(bff(answering(location).url));
			expect(response.headers.get('set-cookie')).toBeNull();
			expect(response.headers.get('location')).toBe(location);
		}
	});

	test('other paths, other statuses and an API cookie set none', async () => {
		const up = answering('/oauth/consent?request_id=r1');
		const app = bff(up.url);
		expect(
			(
				await ask(app, '/oauth/token', { method: 'POST', redirect: 'manual' })
			).headers.get('set-cookie'),
		).toBeNull();
		const ok = bff(answering('/oauth/consent?request_id=r1', 200).url);
		expect((await authorize(ok)).headers.get('set-cookie')).toBeNull();
		const none = bff(answering(null).url);
		expect((await authorize(none)).headers.get('set-cookie')).toBeNull();
	});

	test('the API’s own Set-Cookie is still dropped', async () => {
		const up = api(
			() =>
				new Response(null, {
					status: 302,
					headers: {
						location: '/oauth/consent?request_id=r1',
						'set-cookie': 'api=1',
					},
				}),
		);
		const cookies = (await authorize(bff(up.url))).headers.getSetCookie();
		expect(cookies).toHaveLength(1);
		expect(cookies[0]).not.toContain('api=1');
	});

	test('consent: false turns it off; a custom path follows', async () => {
		const up = answering('/oauth/consent?request_id=r1');
		const off = mcpRelay({ api: up.url, secret, consent: false })(alxia());
		expect(
			(await authorize(off as never)).headers.get('set-cookie'),
		).toBeNull();
		const custom = answering('/consent?request_id=r2');
		const app = mcpRelay({
			api: custom.url,
			secret,
			consent: { path: '/consent' },
		})(alxia());
		expect((await authorize(app as never)).headers.get('set-cookie')).toContain(
			'=r2',
		);
	});

	test('a bad consent path or origin throws a TypeError when declared', () => {
		expect(() =>
			mcpRelay({
				api: 'http://x',
				secret,
				consent: { path: 'consent' as never },
			}),
		).toThrow(TypeError);
		expect(() =>
			mcpRelay({ api: 'http://x', secret, consent: { origin: 'nope' } }),
		).toThrow(TypeError);
		expect(() =>
			mcpRelay({ api: 'http://x', secret, consent: { origin: 'https://' } }),
		).toThrow(TypeError);
	});
});
