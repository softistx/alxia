import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { connect } from 'node:net';
import { alxia, settle, validate } from '../index';
import { CLIENT_GONE } from './answers';

afterEach(() => {
	(console.error as unknown as { mockRestore?: () => void }).mockRestore?.();
});

/** Sends half a chunked body to `port`, then hangs up. */
async function hangUpMidBody(port: number): Promise<void> {
	const socket = connect(port, '127.0.0.1');
	await new Promise((resolve) => socket.once('connect', resolve));
	socket.write(
		'POST /up HTTP/1.1\r\nHost: x\r\nContent-Type: text/plain\r\nTransfer-Encoding: chunked\r\n\r\n5\r\nhello\r\n',
	);
	await Bun.sleep(50);
	socket.destroy();
}

/** An observer settling `next()`: the status of every response, in `seen`. */
function observer(seen: number[]) {
	return async (ctx: object, next: () => Promise<Response>) => {
		const response = await settle(ctx, next());
		seen.push(response.status);
		return response;
	};
}

async function until(done: () => boolean): Promise<void> {
	for (let i = 0; i < 100 && !done(); i++) await Bun.sleep(10);
}

describe('a client that hangs up mid-body', () => {
	test('is no app error: nothing logged, a 499 for an observer', async () => {
		const logged = spyOn(console, 'error').mockImplementation(() => {});
		const seen: number[] = [];
		const app = alxia()
			.use(observer(seen))
			.post('/up', async ({ request, reply }) =>
				reply(200, await request.text()),
			);
		const server = app.listen({ port: 0 });
		try {
			await hangUpMidBody(server.port as number);
			await until(() => seen.length > 0);
			expect(seen).toEqual([CLIENT_GONE]);
			expect(logged).not.toHaveBeenCalled();
		} finally {
			await server.stop(true);
		}
	});

	test('a validated body is no app error either', async () => {
		const logged = spyOn(console, 'error').mockImplementation(() => {});
		const seen: number[] = [];
		const Text = {
			'~standard': {
				version: 1,
				vendor: 'x',
				validate: (value: unknown) => ({ value }),
			},
		} as const;
		const app = alxia()
			.use(observer(seen))
			.post('/up', validate({ body: Text }), ({ reply }) => reply(200, 'ok'));
		const server = app.listen({ port: 0 });
		try {
			await hangUpMidBody(server.port as number);
			await until(() => seen.length > 0);
			expect(seen).toEqual([CLIENT_GONE]);
			expect(logged).not.toHaveBeenCalled();
		} finally {
			await server.stop(true);
		}
	});
});

describe('a bug, wherever the client is', () => {
	test('a bug thrown after the client left is still logged and answered 500', async () => {
		const logged = spyOn(console, 'error').mockImplementation(() => {});
		const seen: number[] = [];
		const app = alxia()
			.use(observer(seen))
			.get('/slow', async () => {
				await Bun.sleep(100);
				throw new TypeError('a real bug');
			});
		const server = app.listen({ port: 0 });
		try {
			const leaving = new AbortController();
			const sent = fetch(`http://127.0.0.1:${server.port}/slow`, {
				signal: leaving.signal,
			}).catch(() => undefined);
			await Bun.sleep(30);
			leaving.abort();
			await sent;
			await until(() => seen.length > 0);
			expect(seen).toEqual([500]);
			expect(logged).toHaveBeenCalledTimes(1);
		} finally {
			await server.stop(true);
		}
	});

	test('a bug under a caller signal it aborted is still logged and answered 500', async () => {
		const logged = spyOn(console, 'error').mockImplementation(() => {});
		const caller = new AbortController();
		const app = alxia().get('/x', () => {
			caller.abort();
			throw new TypeError('a real bug');
		});
		const response = await app.request('/x', { signal: caller.signal });
		expect(response.status).toBe(500);
		expect(logged).toHaveBeenCalledTimes(1);
	});

	test('an error of the app is still logged and answered 500', async () => {
		const logged = spyOn(console, 'error').mockImplementation(() => {});
		const app = alxia().post('/up', () => {
			throw new DOMException('the app aborted its own fetch', 'AbortError');
		});
		const response = await app.request('/up', { method: 'POST', body: 'x' });
		expect(response.status).toBe(500);
		expect(logged).toHaveBeenCalledTimes(1);
	});
});
