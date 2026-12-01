/**
 * `ctx.timeout(seconds)` reaches Bun's `server.timeout` with the request Bun
 * handed over: under a `bodyLimit`, `ctx.request` is a copy, and Bun ignores
 * `server.timeout` on a copy.
 */
import { describe, expect, test } from 'bun:test';
import { z } from 'zod';
import { alxia } from './alxia';
import { validate } from './validate';

/** A stand-in for `Bun.Server` that records what `timeout` is called with. */
function recorder() {
	const calls: { request: Request; seconds: number }[] = [];
	const server = {
		timeout: (request: Request, seconds: number) =>
			void calls.push({ request, seconds }),
		requestIP: () => null,
	} as unknown as Bun.Server<unknown>;
	return { calls, server };
}

const post = () =>
	new Request('http://localhost/work', {
		method: 'POST',
		body: 'payload',
		headers: { 'content-type': 'text/plain' },
	});

describe('ctx.timeout', () => {
	test('under a bodyLimit, ctx.request is a copy and ctx.timeout still reaches the original', async () => {
		const { calls, server } = recorder();
		const seen: Request[] = [];
		const app = alxia()
			.bodyLimit(1024)
			.post('/work', ({ request, timeout, reply }) => {
				seen.push(request);
				timeout(150);
				return reply(200, 'ok');
			});
		const original = post();
		expect((await app.fetch(original, server)).status).toBe(200);
		expect(seen[0]).not.toBe(original);
		expect(calls).toHaveLength(1);
		expect(calls[0]?.request).toBe(original);
		expect(calls[0]?.seconds).toBe(150);
	});

	test('reaches the original request on a route without a limit, and through a validate', async () => {
		const { calls, server } = recorder();
		const app = alxia().get(
			'/work',
			validate({ query: z.object({}) }),
			({ timeout, reply }) => {
				timeout(0);
				return reply(200, 'ok');
			},
		);
		const original = new Request('http://localhost/work');
		await app.fetch(original, server);
		expect(calls[0]?.request).toBe(original);
		expect(calls[0]?.seconds).toBe(0);
	});

	test('is a no-op when no server took the request', async () => {
		const app = alxia().get('/', ({ timeout, reply }) => {
			timeout(5);
			return reply(200, 'ok');
		});
		expect((await app.request('/')).status).toBe(200);
	});
});
