import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { alxia } from '../index';

afterEach(() => {
	(console.error as unknown as { mockRestore?: () => void }).mockRestore?.();
});

/** The raw reply to `raw`, sent over TCP to a real `Bun.serve` on port 0. */
async function rawReply(raw: string): Promise<string> {
	const app = alxia().get('/', ({ reply }) => reply(200, 'ok'));
	const server = app.listen({ port: 0 });
	let text = '';
	try {
		const socket = await Bun.connect({
			hostname: '127.0.0.1',
			port: server.port as number,
			socket: {
				data(_socket, data) {
					text += data.toString();
				},
				open(socket) {
					socket.write(raw);
				},
			},
		});
		for (let i = 0; i < 100 && !text.includes('\r\n\r\n'); i++)
			await Bun.sleep(10);
		socket.end();
	} finally {
		await server.stop(true);
	}
	return text;
}

describe('a request whose URL is not absolute', () => {
	test('HTTP/1.0 without a Host is answered 400, not thrown', async () => {
		const logged = spyOn(console, 'error').mockImplementation(() => {});
		const reply = await rawReply('GET / HTTP/1.0\r\n\r\n');
		expect(reply.split('\r\n')[0]).toContain(' 400 ');
		expect(logged).not.toHaveBeenCalled();
	});

	test('a Host with userinfo is answered 400, not thrown', async () => {
		const logged = spyOn(console, 'error').mockImplementation(() => {});
		const reply = await rawReply(
			'GET / HTTP/1.1\r\nHost: x@example.com\r\n\r\n',
		);
		expect(reply.split('\r\n')[0]).toContain(' 400 ');
		expect(logged).not.toHaveBeenCalled();
	});

	test('a normal request still reaches its route', async () => {
		const reply = await rawReply('GET / HTTP/1.1\r\nHost: example.com\r\n\r\n');
		expect(reply.split('\r\n')[0]).toContain(' 200 ');
	});
});
