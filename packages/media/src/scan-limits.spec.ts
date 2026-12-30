/** A scan and the upload around it: deadlines, backpressure, failures elsewhere. */
import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
} from 'bun:test';
import { alxia } from '@softistx/alxia';
import { png, startMedia, type TestMedia } from '../test/s3';
import {
	PATHS,
	type Spies,
	scanApp,
	spies,
	stream,
	upload,
} from '../test/scan-app';
import { fakeScanner } from '../test/scanner';
import type { MediaBucket } from './bucket';
import { defineMediaKind } from './kind';
import { mediaRoutes } from './routes';
import type { MediaScanner } from './scan-types';

let media: TestMedia;
let seen: Spies;

beforeAll(async () => {
	media = await startMedia('media-scan-limits');
}, 180_000);
afterAll(() => media.s3.stop());
beforeEach(async () => {
	seen = spies();
	await media.reset();
});

/** A body that sends its first chunk, then nothing. */
const stalling = (bytes: Uint8Array) =>
	new ReadableStream<Uint8Array>({
		start(controller) {
			controller.enqueue(bytes.slice(0, 100));
		},
	});

describe('deadlines', () => {
	test.each(PATHS)(
		'%s: a scan slower than the idle deadline is waited for',
		async (path) => {
			const scanner = fakeScanner({ writeMs: 150, endMs: 250 });
			const app = scanApp(path, media.bucket, { scanner }, seen, {
				writeTimeoutMs: 100,
			});
			const response = await app.fetch(upload(path));
			expect(response.status).toBe(200);
			expect(await response.json()).toMatchObject({ scan: 'clean' });
		},
	);

	test.each(['write', 'end'] as const)(
		'a %s past scan.timeoutMs is an unavailable scanner',
		async (at) => {
			const scanner = fakeScanner(
				at === 'write' ? { writeMs: 500 } : { endMs: 500 },
			);
			const app = scanApp(
				'streamed',
				media.bucket,
				{ scanner, timeoutMs: 50 },
				seen,
			);
			const response = await app.fetch(upload('streamed'));
			expect(response.status).toBe(503);
			expect(scanner.sessions[0]?.aborted).toBe(true);
		},
	);

	test('an open past scan.timeoutMs aborts the session that opens late', async () => {
		let aborted = false;
		const scanner: MediaScanner = {
			open: async () => {
				await Bun.sleep(150);
				return {
					write: async () => {},
					end: async () => ({ status: 'clean' }),
					abort: () => {
						aborted = true;
					},
				};
			},
		};
		const app = scanApp(
			'streamed',
			media.bucket,
			{ scanner, timeoutMs: 30 },
			seen,
		);
		expect((await app.fetch(upload('streamed'))).status).toBe(503);
		await Bun.sleep(200);
		expect(aborted).toBe(true);
	});

	test.each(PATHS)(
		'%s: a client that stalls is still refused 408, and the scan aborted',
		async (path) => {
			const scanner = fakeScanner();
			const app = scanApp(path, media.bucket, { scanner }, seen, {
				writeTimeoutMs: 80,
			});
			const bytes = png(300);
			const response = await app.fetch(
				upload(path, bytes, { body: stalling(bytes) }),
			);
			expect(response.status).toBe(408);
			expect(scanner.sessions[0]?.aborted).toBe(true);
			for (const key of seen.puts) {
				expect(await media.bucket.open({ key })).toBeUndefined();
			}
		},
	);

	test('the request is given the time of a scan instead of the server idle timeout', async () => {
		const given: number[] = [];
		const server = {
			timeout: (_: Request, seconds: number) => given.push(seconds),
			requestIP: () => null,
		} as unknown as Bun.Server<unknown>;
		const scanner = fakeScanner();
		const app = scanApp('streamed', media.bucket, { scanner }, seen);
		await app.fetch(upload('streamed'), server);
		const long = scanApp(
			'streamed',
			media.bucket,
			{ scanner, timeoutMs: 600_000 },
			seen,
		);
		await long.fetch(upload('streamed'), server);
		expect(given).toEqual([185, 0]);
	});
});

describe('backpressure', () => {
	test('a scanner that takes nothing stops the client being read', async () => {
		let release = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const scanner: MediaScanner = {
			open: async () => ({
				write: () => gate,
				end: async () => ({ status: 'clean' }),
				abort: () => {},
			}),
		};
		const bytes = png(32 * 1024);
		let pulled = 0;
		const body = new ReadableStream<Uint8Array>(
			{
				pull(controller) {
					if (pulled === bytes.length) return controller.close();
					controller.enqueue(bytes.slice(pulled, pulled + 1024));
					pulled += 1024;
				},
			},
			{ highWaterMark: 0 },
		);
		const app = scanApp('streamed', media.bucket, { scanner }, seen);
		const response = app.fetch(upload('streamed', bytes, { body }));
		await Bun.sleep(200);
		expect(pulled).toBeLessThanOrEqual(2048);
		release();
		expect((await response).status).toBe(200);
		expect(pulled).toBe(bytes.length);
	});
});

describe('an upload that fails elsewhere', () => {
	test.each(PATHS)(
		'%s: a body of the wrong length aborts the scan',
		async (path) => {
			if (path === 'held') return;
			const scanner = fakeScanner();
			const app = scanApp(path, media.bucket, { scanner }, seen);
			const response = await app.fetch(
				upload(path, png(300), { body: stream(png(200)) }),
			);
			expect(response.status).toBe(400);
			expect(scanner.sessions[0]?.aborted).toBe(true);
		},
	);

	test('a bucket that fails aborts the scan', async () => {
		const scanner = fakeScanner();
		const bucket: MediaBucket = {
			...media.bucket,
			put: async () => {
				throw new Error('the bucket is down');
			},
			delete: (params, options) => media.bucket.delete(params, options),
		};
		const app = scanApp('streamed', bucket, { scanner }, seen);
		const response = await app.fetch(upload('streamed'));
		expect(response.status).toBe(500);
		expect(scanner.sessions[0]?.aborted).toBe(true);
	});

	test('a caller that gives up is interrupted, not an unavailable scanner', async () => {
		const controller = new AbortController();
		let asked = false;
		const scanner: MediaScanner = {
			open: async (options) => ({
				write: async () => {
					controller.abort();
					options?.signal?.throwIfAborted();
				},
				end: async () => ({ status: 'clean' }),
				abort: () => {},
			}),
		};
		const app = scanApp(
			'streamed',
			media.bucket,
			{
				scanner,
				onUnavailable: () => {
					asked = true;
					return 'accept';
				},
			},
			seen,
		);
		const response = await app.fetch(
			upload('streamed', png(300), { signal: controller.signal }),
		);
		expect(await response.json()).toEqual({ error: 'interrupted' });
		expect(asked).toBe(false);
		for (const key of seen.puts) {
			expect(await media.bucket.open({ key })).toBeUndefined();
		}
	});
});

describe('the callbacks', () => {
	test('onUnavailable decides for each request', async () => {
		const scanner = fakeScanner({ fail: 'open' });
		const app = scanApp(
			'streamed',
			media.bucket,
			{
				scanner,
				onUnavailable: (ctx) =>
					(ctx as { request: Request }).request.headers.has('x-member')
						? 'accept'
						: 'refuse',
			},
			seen,
		);
		expect((await app.fetch(upload('streamed'))).status).toBe(503);
		const member = upload('streamed');
		member.headers.set('x-member', '1');
		expect((await app.fetch(member)).status).toBe(200);
	});

	test('an onUnavailable that answers neither is a 500, with nothing left', async () => {
		const app = scanApp(
			'streamed',
			media.bucket,
			{
				scanner: fakeScanner({ fail: 'end' }),
				onUnavailable: () => 'later' as never,
			},
			seen,
		);
		expect((await app.fetch(upload('streamed'))).status).toBe(500);
		for (const key of seen.puts) {
			expect(await media.bucket.open({ key })).toBeUndefined();
		}
	});

	test('a scanned that throws removes what was stored', async () => {
		const app = scanApp(
			'streamed',
			media.bucket,
			{
				scanner: fakeScanner(),
				scanned: () => {
					throw new Error('not recorded');
				},
			},
			seen,
		);
		expect((await app.fetch(upload('streamed'))).status).toBe(500);
		expect(seen.puts.length).toBeGreaterThan(0);
		for (const key of seen.puts) {
			expect(await media.bucket.open({ key })).toBeUndefined();
		}
	});

	test('uploaded is given scan', async () => {
		const given: unknown[] = [];
		const app = scanApp(
			'streamed',
			media.bucket,
			{ scanner: fakeScanner() },
			seen,
			{
				uploaded: (result) => {
					given.push(result.scan);
					return result;
				},
			},
		);
		await app.fetch(upload('streamed'));
		expect(given).toEqual(['clean']);
	});
});

describe('without scan', () => {
	test.each(PATHS)('%s: the upload answers what it did', async (path) => {
		const given: object[] = [];
		const app = scanApp(path, media.bucket, undefined, seen, {
			uploaded: (result) => {
				given.push(result);
				return {
					key: result.key,
					contentType: result.contentType,
					size: result.size,
				};
			},
		});
		expect((await app.fetch(upload(path))).status).toBe(200);
		expect(given[0]).not.toHaveProperty('scan');
		const plain = scanApp(path, media.bucket, undefined, seen);
		const body = await (await plain.fetch(upload(path))).json();
		expect(Object.keys(body as object).sort()).toEqual([
			'contentType',
			'key',
			'size',
		]);
	});
});

describe('defineMediaKind', () => {
	const declare = (scan: object) => () =>
		alxia().plugin(
			mediaRoutes(
				[
					defineMediaKind({
						name: 'files',
						accept: ['image/png'],
						maxBytes: 1,
						public: true,
						authorizeWrite: () => true,
						scan: { scanner: fakeScanner(), ...scan },
					}),
				],
				{ bucket: media.bucket },
			),
		);

	test.each([
		[{ scanner: {} }, 'scan.scanner must have an open method'],
		[{ onUnavailable: 'ignore' }, 'scan.onUnavailable must be'],
		[{ onUnscannable: 'ignore' }, 'scan.onUnscannable must be'],
		[{ timeoutMs: 0 }, 'scan.timeoutMs must be'],
		[{ retryAfter: 1.5 }, 'scan.retryAfter must be'],
		[{ scanned: true }, 'scan.scanned must be a function'],
	])('refuses %o', (scan, message) => {
		expect(declare(scan)).toThrow(message);
	});
});
