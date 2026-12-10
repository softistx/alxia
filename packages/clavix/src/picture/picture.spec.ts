import { describe, expect, test } from 'bun:test';
import { alxia, type BaseContext } from '@softistx/alxia';
import type { ClavixTenantUser } from '../machine';
import { clavixPictureHandler, clavixPictureRoute } from './index';

const ISSUER = 'https://acme.clavix.example';
const PICTURE = `${ISSUER}/avatars/a.png`;
const BYTES = new Uint8Array([1, 2, 3, 4]);

const user = (picture: string | null): ClavixTenantUser => ({
	id: 'u1',
	email: 'a@b.c',
	name: null,
	emailVerified: true,
	active: true,
	createdAt: new Date(0),
	givenName: null,
	familyName: null,
	locale: null,
	picture,
});

function setup(
	extra: {
		found?: ClavixTenantUser | null | Error;
		authorize?: boolean;
		images?: (url: string) => Response | Promise<Response>;
		maxBytes?: number;
	} = {},
) {
	const fetched: string[] = [];
	const handler = clavixPictureHandler({
		issuer: ISSUER,
		machine: {
			user: async () => {
				const found = extra.found === undefined ? user(PICTURE) : extra.found;
				if (found instanceof Error) throw found;
				return found;
			},
		},
		authorize: () => extra.authorize ?? true,
		...(extra.maxBytes === undefined ? {} : { maxBytes: extra.maxBytes }),
		fetch: (async (input: URL | string) => {
			const url = String(input);
			fetched.push(url);
			return (extra.images ?? (() => png()))(url);
		}) as unknown as typeof fetch,
	});
	return { handler, fetched };
}

const png = (headers: HeadersInit = {}) =>
	new Response(BYTES, { headers: { 'content-type': 'image/png', ...headers } });

const get = (query = '?v=3', headers: HeadersInit = {}) =>
	new Request(`https://app.example/media/accounts/u1/picture${query}`, {
		headers,
	});

describe('clavixPictureHandler', () => {
	test('streams the picture with an immutable cache when v is given', async () => {
		const { handler } = setup();
		const response = await handler(get(), 'u1');
		expect(response.status).toBe(200);
		expect(response.headers.get('content-type')).toBe('image/png');
		expect(response.headers.get('cache-control')).toBe(
			'private, max-age=31536000, immutable',
		);
		expect(response.headers.get('etag')).toMatch(/^"[0-9a-f]{24}"$/);
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(BYTES);
	});

	test('a short private cache without v', async () => {
		const { handler } = setup();
		const response = await handler(get(''), 'u1');
		expect(response.headers.get('cache-control')).toBe('private, max-age=60');
	});

	test('304 on a matching If-None-Match, without fetching the picture', async () => {
		const { handler, fetched } = setup();
		const etag = (await handler(get(), 'u1')).headers.get('etag') as string;
		fetched.length = 0;
		const response = await handler(
			get('?v=3', { 'if-none-match': etag }),
			'u1',
		);
		expect(response.status).toBe(304);
		expect(fetched).toEqual([]);
	});

	test('HEAD answers the headers only', async () => {
		const { handler } = setup();
		const response = await handler(
			new Request('https://app.example/x?v=1', { method: 'HEAD' }),
			'u1',
		);
		expect(response.status).toBe(200);
		expect(await response.text()).toBe('');
	});

	test('404 when authorize refuses, the user is unknown or has no picture', async () => {
		for (const extra of [
			{ authorize: false },
			{ found: null },
			{ found: user(null) },
		]) {
			const { handler, fetched } = setup(extra);
			const response = await handler(get(), 'u1');
			expect(response.status).toBe(404);
			expect(response.headers.get('cache-control')).toBe('no-store');
			expect(fetched).toEqual([]);
		}
	});

	test('404 on a bad id or version before any lookup', async () => {
		const { handler } = setup();
		expect((await handler(get(), 'a/../b')).status).toBe(404);
		expect((await handler(get('?v=abc'), 'u1')).status).toBe(404);
	});

	test('405 on a method other than GET and HEAD', async () => {
		const { handler } = setup();
		const response = await handler(
			new Request('https://app.example/x', { method: 'POST' }),
			'u1',
		);
		expect(response.status).toBe(405);
	});

	test('SSRF: a picture URL off the issuer origin is never fetched', async () => {
		for (const picture of [
			'https://evil.example/a.png',
			'http://169.254.169.254/latest',
			'https://user:pw@acme.clavix.example/a.png',
			`${ISSUER.replace('https', 'http')}/a.png`,
		]) {
			const { handler, fetched } = setup({ found: user(picture) });
			expect((await handler(get(), 'u1')).status).toBe(404);
			expect(fetched).toEqual([]);
		}
	});

	test('a redirect to another origin is refused, one on the origin is followed', async () => {
		const away = setup({
			images: () =>
				new Response(null, {
					status: 302,
					headers: { location: 'http://127.0.0.1:9/secret' },
				}),
		});
		expect((await away.handler(get(), 'u1')).status).toBe(404);
		expect(away.fetched).toEqual([PICTURE]);

		const same = setup({
			images: (url) =>
				url === PICTURE
					? new Response(null, {
							status: 302,
							headers: { location: '/avatars/b.png' },
						})
					: png(),
		});
		expect((await same.handler(get(), 'u1')).status).toBe(200);
		expect(same.fetched).toEqual([PICTURE, `${ISSUER}/avatars/b.png`]);
	});

	test('404 for a non-image, an SVG or a declared size over the cap', async () => {
		for (const images of [
			() =>
				new Response('<html>', { headers: { 'content-type': 'text/html' } }),
			() =>
				new Response('<svg/>', {
					headers: { 'content-type': 'image/svg+xml' },
				}),
			() => png({ 'content-length': '5000' }),
		]) {
			const { handler } = setup({ images, maxBytes: 1000 });
			expect((await handler(get(), 'u1')).status).toBe(404);
		}
	});

	test('a body that grows past the cap errors the stream', async () => {
		const { handler } = setup({
			maxBytes: 3,
			images: () =>
				new Response(
					new ReadableStream({
						start(c) {
							c.enqueue(new Uint8Array(2));
							c.enqueue(new Uint8Array(2));
							c.close();
						},
					}),
					{ headers: { 'content-type': 'image/png' } },
				),
		});
		const response = await handler(get(), 'u1');
		await expect(response.arrayBuffer()).rejects.toThrow();
	});

	test('404 when the issuer has no such file, 503 when it or Clavix fails', async () => {
		expect(
			(
				await setup({
					images: () => new Response('', { status: 404 }),
				}).handler(get(), 'u1')
			).status,
		).toBe(404);
		const down = await setup({
			images: () => new Response('', { status: 502 }),
		}).handler(get(), 'u1');
		expect(down.status).toBe(503);
		expect(down.headers.get('retry-after')).toBe('30');
		expect(
			(
				await setup({
					images: () => {
						throw new Error('network');
					},
				}).handler(get(), 'u1')
			).status,
		).toBe(503);
		expect(
			(await setup({ found: new Error('clavix down') }).handler(get(), 'u1'))
				.status,
		).toBe(503);
	});
});

describe('clavixPictureRoute', () => {
	test('serves GET /media/accounts/:accountId/picture', async () => {
		const { handler } = setup();
		const app = alxia().plugin(clavixPictureRoute(handler));
		const response = await app.fetch(
			new Request('https://app.example/media/accounts/u1/picture?v=3'),
		);
		expect(response.status).toBe(200);
		expect(response.headers.get('content-type')).toBe('image/png');
	});

	test('authorize reads the viewer the app put in the context', async () => {
		type Ctx = BaseContext & { viewer: { canSee: string } | null };
		const handler = clavixPictureHandler<Ctx>({
			issuer: ISSUER,
			machine: { user: async () => user(PICTURE) },
			authorize: (_request, accountId, { viewer }) =>
				viewer?.canSee === accountId,
			fetch: (async () => png()) as unknown as typeof fetch,
		});
		const app = alxia()
			.derive(({ request }) => ({
				viewer: request.headers.has('x-viewer')
					? { canSee: request.headers.get('x-viewer') as string }
					: null,
			}))
			.plugin(clavixPictureRoute(handler));
		const ask = (viewer?: string) =>
			app.fetch(
				new Request('https://app.example/media/accounts/u1/picture', {
					headers: viewer === undefined ? {} : { 'x-viewer': viewer },
				}),
			);
		expect((await ask('u1')).status).toBe(200);
		expect((await ask('u2')).status).toBe(404);
		expect((await ask()).status).toBe(404);
	});

	test('a handler called by hand passes the context as its third argument', async () => {
		const seen: unknown[] = [];
		const handler = clavixPictureHandler<{ tag: string }>({
			issuer: ISSUER,
			machine: { user: async () => user(PICTURE) },
			authorize: (_request, _id, context) => {
				seen.push(context.tag);
				return true;
			},
			fetch: (async () => png()) as unknown as typeof fetch,
		});
		expect((await handler(get(), 'u1', { tag: 'x' })).status).toBe(200);
		expect(seen).toEqual(['x']);
	});

	test('a typed context is required by the route and by the handler call', () => {
		type Ctx = BaseContext & { viewer: string };
		const handler = clavixPictureHandler<Ctx>({
			issuer: ISSUER,
			machine: { user: async () => user(PICTURE) },
			authorize: (_request, _id, { viewer }) => viewer !== '',
		});
		// Compile-time only: never called.
		const _checks = () => {
			// @ts-expect-error this app gives no `viewer`
			alxia().plugin(clavixPictureRoute(handler));
			// @ts-expect-error the context is required once `Ctx` is typed
			void handler(get(), 'u1');
		};
		expect(_checks).toBeInstanceOf(Function);
	});
});
