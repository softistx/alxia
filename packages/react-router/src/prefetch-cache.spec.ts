import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { dontReuse, prefetchCache, reusably } from './prefetch-cache';

const PREFETCH = {
	'sec-purpose': 'prefetch',
	referer: 'http://localhost/',
};

/** An app whose `/x.data` answers as React Router would, with what a test gives. */
const app = (
	answer: () => Response = () => new Response('data'),
	during: () => void = () => {},
) =>
	alxia()
		.use(prefetchCache())
		.all('/*', (ctx) =>
			reusably(ctx, async () => {
				during();
				return answer();
			}),
		)
		.post('/*', ({ reply }) => reply(200, 'done'));

const cacheOf = async (
	server: ReturnType<typeof app>,
	path = '/x.data',
	headers: Record<string, string> = PREFETCH,
) => (await server.request(path, { headers })).headers.get('cache-control');

describe('prefetchCache', () => {
	test('lets the browser reuse the data of a prefetch, per cookie', async () => {
		const response = await app().request('/x.data', { headers: PREFETCH });
		expect(response.headers.get('cache-control')).toBe('private, max-age=5');
		expect(response.headers.get('vary')).toBe('Cookie, Referer');
	});

	test('leaves a navigation and a document as they are', async () => {
		expect(await cacheOf(app(), '/x.data', {})).toBeNull();
		expect(await cacheOf(app(), '/x', PREFETCH)).toBeNull();
	});

	test('never keeps a failure, a redirect, a cookie or a route that chose', async () => {
		const answers = [
			new Response('no', { status: 500 }),
			new Response('to', { status: 202 }),
			new Response('data', { headers: { 'set-cookie': 'a=1' } }),
		];
		for (const answer of answers)
			expect(await cacheOf(app(() => answer))).toBeNull();
		const chose = () =>
			new Response('data', { headers: { 'cache-control': 'no-cache' } });
		expect(await cacheOf(app(chose))).toBe('no-cache');
		expect(await cacheOf(app(undefined, dontReuse))).toBeNull();
	});

	test('never keeps the current page, which revalidate() asks for', async () => {
		for (const [path, page] of [
			['/x.data?q=1', '/x?q=1'],
			['/_root.data', '/'],
			['/x.data?_routes=a', '/x'],
		] as const)
			expect(
				await cacheOf(app(), path, {
					...PREFETCH,
					referer: `http://localhost${page}`,
				}),
			).toBeNull();
	});

	test('keeps nothing when no Referer says which page asks', async () => {
		expect(
			await cacheOf(app(), '/x.data', { 'sec-purpose': 'prefetch' }),
		).toBeNull();
	});

	test('takes the freshness back from a cookie set after the answer', async () => {
		const server = alxia()
			.use(prefetchCache())
			.use(async (_ctx, next) => {
				const response = await next();
				response.headers.append('set-cookie', 'late=1');
				return response;
			})
			.all('/*', (ctx) => reusably(ctx, async () => new Response('data')));
		const response = await server.request('/x.data', { headers: PREFETCH });
		expect(response.headers.get('cache-control')).toBe('private, no-store');
	});

	test('stamps a write a browser sent, so nothing older is read again', async () => {
		const write = (headers: Record<string, string>) =>
			app().request('/x', { method: 'POST', headers });
		const [first, second] = await Promise.all([
			write({ 'sec-fetch-mode': 'cors' }),
			write({ 'sec-fetch-mode': 'cors' }),
		]);
		expect(first.headers.getSetCookie()[0]).toMatch(/^__alxia_data=\w{8};/);
		expect(first.headers.getSetCookie()).not.toEqual(
			second.headers.getSetCookie(),
		);
		expect((await write({})).headers.getSetCookie()).toEqual([]);
	});

	test('without it, a prefetch is answered as before', async () => {
		const server = alxia().all('/*', (ctx) =>
			reusably(ctx, async () => new Response('data')),
		);
		const response = await server.request('/x.data', { headers: PREFETCH });
		expect(response.headers.get('cache-control')).toBeNull();
	});
});
