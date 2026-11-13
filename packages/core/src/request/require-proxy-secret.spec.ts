import { describe, expect, test } from 'bun:test';
import { alxia } from '../app/alxia';
import { MCP_RELAY_PATHS, OAUTH_LIMITED_PATHS } from './relay-paths';
import { requireProxySecret } from './require-proxy-secret';

const secret = { header: 'x-app-proxy-secret', value: 'k3y-0f-sixteen+chars' };

function app(errors?: 'problem') {
	return alxia(errors ? { errors } : {})
		.use(requireProxySecret({ paths: MCP_RELAY_PATHS, secret }))
		.get('/mcp', ({ reply }) => reply(200, 'mcp'))
		.post('/oauth/token', ({ reply }) => reply(200, 'token'))
		.get('/graphql', ({ reply }) => reply(200, 'graphql'))
		.get('/mcpx', ({ reply }) => reply(200, 'mcpx'));
}

const call = (
	path: string,
	headers: Record<string, string> = {},
	method = 'GET',
	errors?: 'problem',
) =>
	app(errors).fetch(
		new Request(`http://api.internal${path}`, { method, headers }),
	);

describe('MCP_RELAY_PATHS and OAUTH_LIMITED_PATHS', () => {
	test('the relayed paths: /mcp, the four OAuth endpoints and the two well-known documents', () => {
		expect([...MCP_RELAY_PATHS]).toEqual([
			'/mcp',
			'/oauth/authorize',
			'/oauth/token',
			'/oauth/register',
			'/oauth/revoke',
			'/.well-known/oauth-authorization-server',
			'/.well-known/oauth-protected-resource/mcp',
		]);
	});

	test('the rate-limited paths are the four OAuth endpoints, not the consent page', () => {
		expect([...OAUTH_LIMITED_PATHS]).toEqual([
			'/oauth/authorize',
			'/oauth/token',
			'/oauth/register',
			'/oauth/revoke',
		]);
		for (const path of OAUTH_LIMITED_PATHS)
			expect(MCP_RELAY_PATHS).toContain(path);
		expect(MCP_RELAY_PATHS).not.toContain('/oauth/consent' as never);
	});
});

describe('requireProxySecret', () => {
	test('a guarded path with the right secret goes on', async () => {
		const res = await call('/mcp', { [secret.header]: secret.value });
		expect(res.status).toBe(200);
		expect(await res.text()).toBe('mcp');
		const token = await call(
			'/oauth/token',
			{ [secret.header]: secret.value },
			'POST',
		);
		expect(await token.text()).toBe('token');
	});

	test('a guarded path without the secret, or with a wrong one, is a 403', async () => {
		for (const headers of [{}, { [secret.header]: 'not-the-secret-at-all' }]) {
			const res = await call('/mcp', headers);
			expect(res.status).toBe(403);
			expect(await res.json()).toEqual({ error: 'proxy_secret_required' });
		}
	});

	test('a guarded path no route serves is refused too, before the 404', async () => {
		const res = await call('/.well-known/oauth-authorization-server');
		expect(res.status).toBe(403);
		const relayed = await call('/.well-known/oauth-authorization-server', {
			[secret.header]: secret.value,
		});
		expect(relayed.status).toBe(404);
	});

	test('a path written another way is still guarded: case, slashes, encoding, under it', async () => {
		for (const path of [
			'/MCP',
			'/mcp/',
			'//mcp',
			'/%6dcp',
			'/mcp/anything',
			'/oauth/token/',
			'/OAuth/Token',
		]) {
			expect((await call(path, {}, 'POST')).status).toBe(403);
		}
	});

	test('every other path goes on without the secret, a neighbour by prefix included', async () => {
		expect(await (await call('/graphql')).text()).toBe('graphql');
		expect(await (await call('/mcpx')).text()).toBe('mcpx');
		expect((await call('/oauth/consent')).status).toBe(404);
	});

	test('under errors: "problem", the refusal is a problem', async () => {
		const res = await call('/mcp', {}, 'GET', 'problem');
		expect(res.status).toBe(403);
		expect(res.headers.get('content-type')).toBe('application/problem+json');
		expect(await res.json()).toMatchObject({
			status: 403,
			instance: '/mcp',
			detail: 'This path is reached through the application only',
			code: 'proxy_secret_required',
		});
	});

	test('an encoded slash or an undecodable path is guarded too: fail closed', async () => {
		for (const path of ['/oauth%2Ftoken', '/mcp%zz', '/mcp/%zz']) {
			expect((await call(path, {}, 'POST')).status).toBe(403);
		}
	});

	test('a route declared before the guard is not guarded: order is meaning', async () => {
		const early = alxia()
			.get('/mcp', ({ reply }) => reply(200, 'early'))
			.use(requireProxySecret({ paths: ['/mcp'], secret }));
		const res = await early.fetch(new Request('http://api.internal/mcp'));
		expect(res.status).toBe(200);
	});

	test('a list of values accepts each, for a rotation', async () => {
		const rotating = {
			header: secret.header,
			value: ['a'.repeat(16), 'b'.repeat(16)],
		};
		const guarded = alxia()
			.use(requireProxySecret({ paths: ['/mcp'], secret: rotating }))
			.get('/mcp', ({ reply }) => reply(200, 'ok'));
		for (const value of rotating.value) {
			const res = await guarded.fetch(
				new Request('http://api.internal/mcp', {
					headers: { [secret.header]: value },
				}),
			);
			expect(res.status).toBe(200);
		}
		const wrong = await guarded.fetch(
			new Request('http://api.internal/mcp', {
				headers: { [secret.header]: 'c'.repeat(16) },
			}),
		);
		expect(wrong.status).toBe(403);
	});
});

describe('requireProxySecret, declared wrong', () => {
	test('an empty or short secret throws, never turning the check off', () => {
		expect(() =>
			requireProxySecret({
				paths: MCP_RELAY_PATHS,
				secret: { header: secret.header, value: '' },
			}),
		).toThrow(
			'requireProxySecret: secret.value must be a string, or a non-empty list of them, of 16 characters or more',
		);
	});

	test('a forwarding header as the secret header throws', () => {
		expect(() =>
			requireProxySecret({
				paths: MCP_RELAY_PATHS,
				secret: { header: 'x-forwarded-for', value: secret.value },
			}),
		).toThrow('requireProxySecret: secret.header must not be host');
	});

	test('no paths, or a path that is no literal path, throws', () => {
		expect(() => requireProxySecret({ paths: [], secret })).toThrow(
			'requireProxySecret: paths must be a non-empty list of paths, such as MCP_RELAY_PATHS',
		);
		for (const path of [
			'mcp',
			'/',
			'/mcp/',
			'/users/:id',
			'/files/*',
			'/a//b',
		]) {
			expect(() =>
				requireProxySecret({ paths: [path as `/${string}`], secret }),
			).toThrow(
				`requireProxySecret: each path is a literal path such as "/mcp", not ${JSON.stringify(path)}`,
			);
		}
	});

	test('the types refuse a path that is not one, and an unset value', () => {
		const unset: string | undefined = process.env['NO_SUCH_PROXY_SECRET'];
		const never = () => {
			// @ts-expect-error a path starts with a slash
			requireProxySecret({ paths: ['mcp'], secret });
			requireProxySecret({
				paths: MCP_RELAY_PATHS,
				// @ts-expect-error a string | undefined variable is not a value
				secret: { header: secret.header, value: unset },
			});
		};
		expect(never).toThrow('requireProxySecret: ');
	});

	test('given uncalled, it throws at declaration', () => {
		expect(() => alxia().use(requireProxySecret as never)).toThrow(
			'use(): argument 1 looks like a factory (requireProxySecret): call it, use(requireProxySecret())',
		);
	});
});
