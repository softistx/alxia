import { describe, expect, test } from 'bun:test';
import { type BaseContext, health, isHealthRoute } from '@softistx/alxia';
// By its published name, as the fixture's build imports it: see
// test/react-router-helpers.ts.
import {
	alxiaContext,
	createServer,
	isReactRouterRoute,
} from '@softistx/alxia-react-router';
import { pageHeaders, secureHeaders } from '@softistx/alxia-secure-headers';
import { configure } from '../fixture/base';
import { browser, CLIENT, text } from '../test/fixture';
import { build, loadBuild } from '../test/react-router-helpers';

loadBuild();

/** A guard: every route declared after it refuses a request without `x-pass`. */
const refused = ({ request, reply }: BaseContext) =>
	request.headers.has('x-pass') ? {} : reply(401, { error: 'refused' });

describe('createServer', () => {
	test('with no options, the pages are served behind a fresh app', async () => {
		const app = createServer().create({ build, client: CLIENT });
		const response = await app.request('/', {
			headers: { ...browser, 'x-user': 'Ada' },
		});
		expect(response.status).toBe(200);
		// Nothing derives `user`.
		expect(text(await response.text())).toContain('<h1>Hello anonymous</h1>');
	});

	test("configure's middlewares and routes run before the pages, its context read by the loaders", async () => {
		const app = createServer({ configure }).create({ build, client: CLIENT });
		const page = await app.request('/', {
			headers: { ...browser, 'x-user': 'Ada' },
		});
		expect(text(await page.text())).toContain('<h1>Hello Ada</h1>');
		const health = await app.request('/api/health');
		expect(await health.json()).toEqual({ ok: true });
	});

	test("the client's files come before configure's middlewares, and after beforeAll's", async () => {
		const asset = (app: { request(path: string): Promise<Response> }) =>
			app.request('/robots.txt');
		const configured = createServer({
			configure: (app) => app.derive(refused),
		}).create({ build, client: CLIENT });
		expect((await asset(configured)).status).toBe(200);
		expect((await configured.request('/', { headers: browser })).status).toBe(
			401,
		);
		const first = createServer({
			beforeAll: (app) => app.derive(refused),
		}).create({ build, client: CLIENT });
		expect((await asset(first)).status).toBe(401);
	});

	test("beforeAll's secureHeaders reaches the client's files and keeps their cache headers, configure's pageHeaders the pages", async () => {
		const app = createServer({
			beforeAll: (app) =>
				app.use(
					secureHeaders({
						contentSecurityPolicy: false,
						strictTransportSecurity: 'max-age=31536000; includeSubDomains',
					}),
				),
			configure: (app) => app.use(pageHeaders({ https: true })),
		}).create({ build, client: CLIENT });
		const asset = await app.request('/robots.txt');
		expect(asset.status).toBe(200);
		expect(asset.headers.get('x-content-type-options')).toBe('nosniff');
		expect(asset.headers.get('cross-origin-resource-policy')).toBe(
			'same-origin',
		);
		expect(asset.headers.get('strict-transport-security')).toContain(
			'max-age=',
		);
		expect(asset.headers.has('content-security-policy')).toBe(false);
		// The client's files keep the cache header they were served with.
		expect(asset.headers.get('cache-control')).not.toContain('no-store');
		const page = await app.request('/', { headers: browser });
		expect(page.headers.get('content-security-policy')).toContain('nonce-');
		expect(page.headers.get('cache-control')).toBe('private, no-store');
	});

	test("a configure-only pageHeaders leaves the client's files without nosniff", async () => {
		const app = createServer({
			configure: (app) => app.use(pageHeaders({ https: true })),
		}).create({ build, client: CLIENT });
		const asset = await app.request('/robots.txt');
		expect(asset.status).toBe(200);
		expect(asset.headers.has('x-content-type-options')).toBe(false);
		const page = await app.request('/', { headers: browser });
		expect(page.headers.get('x-content-type-options')).toBe('nosniff');
	});

	test('beforeAll and configure chain their types and their apps', async () => {
		const app = createServer({
			beforeAll: (app) => app.decorate({ region: 'eu' }),
			configure: (app) =>
				app.get('/api/region', ({ region, reply }) => reply.ok({ region })),
		}).create({ build });
		expect(await (await app.request('/api/region')).json()).toEqual({
			region: 'eu',
		});
	});

	test('getLoadContext gets the context configure built, alxiaContext already set', async () => {
		const seen: unknown[] = [];
		const app = createServer({
			configure,
			getLoadContext: (ctx, context) => {
				seen.push(ctx.user?.name, context.get(alxiaContext) === ctx);
			},
		}).create({ build });
		await app.request('/', { headers: { ...browser, 'x-user': 'Di' } });
		expect(seen).toEqual(['Di', true]);
	});

	test('client: false serves none of the client build', () => {
		const app = createServer({ client: false }).create({
			build,
			client: CLIENT,
		});
		const paths = app.routes.map((route) => route.path);
		expect(paths).not.toContain('/assets/*');
		expect(paths).toContain('/*');
	});

	test('in development the client build is left to Vite', () => {
		const app = createServer().create({
			build,
			client: CLIENT,
			mode: 'development',
		});
		expect(app.routes.map((route) => route.path)).not.toContain('/assets/*');
	});

	test("the options override the plugin's wiring", async () => {
		let calls = 0;
		const app = createServer({
			mode: 'development',
			client: CLIENT,
			build: () => {
				calls += 1;
				return build;
			},
		}).create({
			build: () => {
				throw new Error('not this one');
			},
			mode: 'production',
		});
		await app.request('/', { headers: browser });
		await app.request('/', { headers: browser });
		// Development: the option's function on every request, and no client.
		expect(calls).toBe(2);
		expect(app.routes.map((route) => route.path)).not.toContain('/assets/*');
	});

	test('isReactRouterRoute names the client files createServer declared, not configure’s routes', () => {
		const app = createServer({ configure }).create({ build, client: CLIENT });
		expect(
			app.routes
				.filter(isReactRouterRoute)
				.map((route) => `${route.method} ${route.path}`),
		).toEqual([
			'GET /assets/*',
			'GET /robots.txt',
			'GET /*',
			'POST /*',
			'PUT /*',
			'PATCH /*',
			'DELETE /*',
		]);
	});

	test('each create is a new app', () => {
		const server = createServer({ configure });
		expect(server.create({ build })).not.toBe(server.create({ build }));
	});
});

describe('the types', () => {
	test('configure, beforeAll and getLoadContext are typed by the app they build', () => {
		const typed = () => {
			createServer({
				configure,
				getLoadContext: ({ user }) => void user?.name,
			});
			createServer({
				configure,
				// @ts-expect-error: nothing in configure derives `tenant`
				getLoadContext: ({ tenant }) => void tenant,
			});
			createServer({
				// @ts-expect-error: configure returns the app
				configure: (app) => void app,
			});
			createServer({
				// @ts-expect-error: beforeAll returns the app
				beforeAll: (app) => void app,
			});
			createServer({
				beforeAll: (app) => app.decorate({ region: 'eu' }),
				configure: (app) => app.derive(({ region }) => ({ upper: region })),
				getLoadContext: ({ region, upper }) => void `${region}${upper}`,
			});
			createServer({
				// @ts-expect-error: nothing before configure decorates `region`
				configure: (app) => app.derive(({ region }) => ({ region })),
			});
			// @ts-expect-error: client is a path, a URL or false
			createServer({ client: true });
		};
		expect(typed).toBeFunction();
	});

	describe('health', () => {
		const probe = (health: Parameters<typeof createServer>[0] = {}) =>
			createServer(health).create({ build, client: CLIENT });

		test('a path answers 200 ok, uncached, with no cookie, before every middleware', async () => {
			const app = probe({
				health: '/healthz',
				beforeAll: (a) => a.derive(refused),
				configure: (a) => a.derive(refused),
			});
			const response = await app.request('/healthz');
			expect(response.status).toBe(200);
			expect(await response.text()).toBe('ok');
			expect(response.headers.get('content-type')).toContain('text/plain');
			expect(response.headers.get('cache-control')).toBe('no-store');
			expect(response.headers.get('set-cookie')).toBeNull();
			// The guards still refuse the pages.
			expect((await app.request('/', { headers: browser })).status).toBe(401);
		});

		test("the probe is core's health() route, which matchesSpec leaves out", async () => {
			const app = probe({ health: '/health' });
			const route = app.routes.find((r) => r.path === '/health');
			expect(route).toBeDefined();
			expect(isHealthRoute(route as never)).toBe(true);
			// Liveness alone: no /ready.
			expect((await app.request('/ready')).status).not.toBe(200);
		});

		test('a check that never settles answers 503 after the timeout', async () => {
			const app = probe({
				health: { check: () => new Promise(() => {}), timeout: 20 },
			});
			expect((await app.request('/health')).status).toBe(503);
		});

		test("core's health() on another path adds /ready beside the probe; its default path is refused", async () => {
			const app = probe({
				health: '/health',
				beforeAll: (a) => a.plugin(health({ path: '/live' })),
			});
			expect(await (await app.request('/health')).text()).toBe('ok');
			expect((await app.request('/live')).status).toBe(200);
			expect((await app.request('/ready')).status).toBe(200);
			expect(() =>
				probe({ health: '/health', beforeAll: (a) => a.plugin(health()) }),
			).toThrow('GET /health is declared twice');
			expect(() =>
				probe({
					health: '/health',
					configure: (a) => a.plugin(health()),
				}),
			).toThrow('GET /health is declared twice');
		});

		test('{ path } defaults to /health', async () => {
			const app = probe({ health: {} });
			expect((await app.request('/health')).status).toBe(200);
		});

		test('check: 503 when it returns false, throws or rejects, 200 otherwise', async () => {
			for (const [check, status] of [
				[() => false, 503],
				[
					() => {
						throw new Error('down');
					},
					503,
				],
				[async () => Promise.reject(new Error('down')), 503],
				[async () => true, 200],
				[() => undefined, 200],
			] as const) {
				const app = probe({ health: { path: '/health', check } });
				const response = await app.request('/health');
				expect(response.status).toBe(status);
				expect(response.headers.get('cache-control')).toBe('no-store');
				expect(response.headers.get('set-cookie')).toBeNull();
			}
		});

		test('without the option there is no probe', async () => {
			expect((await probe().request('/health')).status).not.toBe(200);
		});
	});
});
