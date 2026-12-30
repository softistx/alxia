import { describe, expect, test } from 'bun:test';
import {
	createRequestHandler,
	type MiddlewareFunction,
	type ServerBuild,
} from 'react-router';
import { setup, signIn } from '../../test/clavix/setup';
import { APP } from '../../test/oidc/fake-issuer';
import type { ClavixRoutes } from './types';

type Setup = ReturnType<typeof setup>;
type Args = { request: Request };

/** A server build of resource routes under the root middleware, run by React Router's real handler. */
function handlerOf(s: Setup, loaders: Record<string, (a: Args) => unknown>) {
	const route = (id: string, module: object) => ({
		id,
		parentId: 'root',
		path: id,
		index: undefined,
		caseSensitive: undefined,
		module,
	});
	const routes = Object.fromEntries(
		Object.entries(loaders).map(([id, loader]) => [
			id,
			route(id, { loader, action: loader }),
		]),
	);
	const build = {
		entry: {
			module: {
				default: async (_: Request, status: number, headers: Headers) =>
					new Response('document', { status, headers }),
			},
		},
		routes: {
			root: {
				id: 'root',
				path: '',
				module: {
					default: () => null,
					middleware: [s.clavix.middleware satisfies MiddlewareFunction],
				},
			},
			...routes,
		},
		assets: {
			routes: {},
			entry: { imports: [], module: '' },
			url: '',
			version: '',
		},
		future: {},
		ssr: true,
		isSpaMode: false,
		publicPath: '/',
		basename: '/',
		routeDiscovery: { mode: 'initial' },
		assetsBuildDirectory: '',
	} as unknown as ServerBuild;
	const handle = createRequestHandler(build, 'production');
	return (path: string, init?: RequestInit) =>
		handle(new Request(`${APP}${path}`, init));
}

/** The session cookie's `Set-Cookie` lines of a response. */
const sessionCookies = (response: Response) =>
	response.headers.getSetCookie().filter((c) => c.startsWith('__Host-clavix='));

/** A session whose access token is already inside the refresh skew: the first read rotates it. */
async function stale() {
	const s = setup({ expiresIn: 30 });
	const { cookie } = await signIn(s);
	s.seen.length = 0;
	return { s, headers: { cookie } };
}

const read = ({ request }: Args) => {
	return rotate(request);
};
let current: Setup;
const rotate = async (request: Request) => {
	await current.clavix.userOf(request);
	return { ok: true };
};

describe('clavix.middleware, its type', () => {
	test("fits the array React Router's Route.MiddlewareFunction[] annotates", () => {
		// What a route's generated `Route.MiddlewareFunction` is: checked by `typecheck`.
		const middleware: MiddlewareFunction<Response>[] = [
			setup().clavix.middleware,
		];
		expect(middleware).toHaveLength(1);
	});

	test("an app's mock that only calls next() still fits", () => {
		const middleware: ClavixRoutes['middleware'] = (_args, next) => next();
		const fits: MiddlewareFunction<Response> = middleware;
		expect(fits).toBe(middleware);
	});
});

describe('clavix.middleware, through the router', () => {
	test('a loader that read the session gets the rotated cookie, on a document and on a .data request', async () => {
		const { s, headers } = await stale();
		current = s;
		const handle = handlerOf(s, { orders: read });
		for (const path of ['/orders', '/orders.data']) {
			const response = await handle(path, { headers });
			expect(response.status).toBe(200);
			expect(sessionCookies(response)).toHaveLength(1);
		}
	});

	test('the middleware receives the very Request the loaders read the session from', async () => {
		const { s, headers } = await stale();
		current = s;
		const seen: Request[] = [];
		const handle = handlerOf(s, {
			orders: ({ request }) => {
				seen.push(request);
				return rotate(request);
			},
		});
		const response = await handle('/orders', { headers });
		expect(seen).toHaveLength(1);
		// The state is keyed by that request: the cookie only appears if it is the middleware's.
		expect(await s.clavix.refreshedCookies(seen[0] as Request)).toHaveLength(1);
		expect(sessionCookies(response)).toHaveLength(1);
	});

	test('a thrown redirect and a thrown response carry the cookie', async () => {
		const { s, headers } = await stale();
		current = s;
		const handle = handlerOf(s, {
			go: async ({ request }) => {
				await rotate(request);
				throw new Response(null, { status: 302, headers: { location: '/x' } });
			},
			gone: async ({ request }) => {
				await rotate(request);
				throw new Response('gone', { status: 404 });
			},
		});
		for (const path of ['/go', '/gone']) {
			const response = await handle(path, { headers });
			expect([302, 404]).toContain(response.status);
			expect(sessionCookies(response)).toHaveLength(1);
		}
		const data = await handle('/go.data', { headers });
		expect(sessionCookies(data)).toHaveLength(1);
		const dataThrown = await handle('/gone.data', { headers });
		expect(sessionCookies(dataThrown)).toHaveLength(1);
	});

	test('a resource route that already added the cookie by hand gets it once', async () => {
		const { s, headers } = await stale();
		current = s;
		const handle = handlerOf(s, {
			file: async ({ request }) => {
				await rotate(request);
				return s.clavix.withRefreshedCookies(request, new Response('bytes'));
			},
		});
		const response = await handle('/file', { headers });
		expect(await response.text()).toBe('bytes');
		expect(sessionCookies(response)).toHaveLength(1);
	});

	test('the cookie is never put after the one that ends the session', async () => {
		const { s, headers } = await stale();
		current = s;
		const handle = handlerOf(s, {
			out: async ({ request }) => {
				await rotate(request);
				return new Response(null, {
					status: 204,
					headers: { 'set-cookie': await s.clavix.clearCookie() },
				});
			},
		});
		const response = await handle('/out', { headers });
		const cookies = sessionCookies(response);
		expect(cookies).toHaveLength(1);
		expect(cookies[0]).toContain('Max-Age=0');
	});

	test('the sign-out route after a read that rotated sets only its clearing cookie', async () => {
		const { s, headers } = await stale();
		current = s;
		const handle = handlerOf(s, {
			out: async ({ request }) => {
				await rotate(request);
				return s.clavix.routes.signOut.action({ request });
			},
		});
		const response = await handle('/out', {
			method: 'POST',
			headers: { ...headers, origin: APP },
		});
		const cookies = sessionCookies(response);
		expect(cookies).toHaveLength(1);
		expect(cookies[0]).toContain('Max-Age=0');
	});

	test('an anonymous request gets no cookie and reaches nothing', async () => {
		const s = setup();
		current = s;
		const handle = handlerOf(s, { orders: read });
		const response = await handle('/orders');
		expect(response.headers.getSetCookie()).toEqual([]);
		expect(s.seen).toEqual([]);
	});

	test('a request that never reads the session starts no refresh', async () => {
		const { s, headers } = await stale();
		current = s;
		const handle = handlerOf(s, { health: () => ({ up: true }) });
		const response = await handle('/health', { headers });
		expect(response.headers.getSetCookie()).toEqual([]);
		expect(s.seen).toEqual([]);
	});

	test('a request whose cookie is current gets no cookie', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		current = s;
		const handle = handlerOf(s, { orders: read });
		const response = await handle('/orders', { headers: { cookie } });
		expect(response.headers.getSetCookie()).toEqual([]);
	});

	test('a response with no Set-Cookie stays the same object when nothing was refreshed', async () => {
		const s = setup();
		const mw = s.clavix.middleware;
		const original = new Response('x');
		const out = await mw(
			{ request: new Request(`${APP}/`) },
			async () => original,
		);
		expect(out).toBe(original);
		const notResponse = { data: 1 };
		expect(
			await mw({ request: new Request(`${APP}/`) }, async () => notResponse),
		).toBe(notResponse);
	});

	test('a response that gains the session cookie is not left to a shared cache', async () => {
		const policyOf = async (policy?: string) => {
			const { s, headers } = await stale();
			const request = new Request(`${APP}/media/x.webp`, { headers });
			const response = await s.clavix.middleware({ request }, async () => {
				await s.clavix.userOf(request);
				return new Response('x', {
					headers: policy === undefined ? {} : { 'Cache-Control': policy },
				});
			});
			expect(response.headers.getSetCookie()).toHaveLength(1);
			return response.headers.get('Cache-Control');
		};
		expect(await policyOf('public, max-age=31536000, immutable')).toBe(
			'private, no-store',
		);
		expect(await policyOf()).toBe('private, no-store');
		expect(await policyOf('private="Set-Cookie", max-age=60')).toBe(
			'private, no-store',
		);
		expect(await policyOf('Private, max-age=60')).toBe('Private, max-age=60');
		expect(await policyOf('no-store')).toBe('no-store');
	});

	test('a refresh that first happens after the response was returned is not added (a streamed promise)', async () => {
		const { s, headers } = await stale();
		const request = new Request(`${APP}/orders`, { headers });
		let late: Promise<unknown> = Promise.resolve();
		const response = await s.clavix.middleware({ request }, async () => {
			// The shell is returned; the session is only read by a deferred promise.
			late = new Promise((r) => setTimeout(r, 5)).then(() =>
				s.clavix.userOf(request),
			);
			return new Response('shell');
		});
		await late;
		expect(response.headers.getSetCookie()).toEqual([]);
		expect(await s.clavix.refreshedCookies(request)).toHaveLength(1);
	});
});
