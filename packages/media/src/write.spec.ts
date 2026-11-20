import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	spyOn,
	test,
} from 'bun:test';
import { alxia } from '@softistx/alxia';
import { KiB, mediaApp, type Viewer } from '../test/app';
import { pdf, png, startMedia, type TestMedia } from '../test/s3';
import { defineMediaKind, mediaRoutes } from '.';
import type { MediaBucket } from './bucket';
import { isMediaKey } from './key';

let media: TestMedia;
let app: ReturnType<typeof mediaApp>;

/** Whatever answers a request: the media app, or one built in a spec. */
interface Target {
	request(path: string, init: RequestInit): Response | Promise<Response>;
}

const put = (
	body: BodyInit | null,
	headers: Record<string, string> = {},
	target: Target = app,
	path = '/media/files',
) =>
	target.request(path, {
		method: 'PUT',
		body,
		headers: {
			'x-viewer': 'writer',
			'content-type': 'image/png',
			// A server sets it from the wire; an in-process Request has none.
			...(body instanceof Uint8Array
				? { 'content-length': String(body.length) }
				: {}),
			...headers,
		},
	});

/** A body that does not declare its length. */
const chunked = (bytes: Uint8Array, size = 100) =>
	new ReadableStream<Uint8Array>({
		start(controller) {
			for (let i = 0; i < bytes.length; i += size) {
				controller.enqueue(bytes.slice(i, i + size));
			}
			controller.close();
		},
	});

beforeAll(async () => {
	media = await startMedia('media-write');
	app = mediaApp(media.bucket);
}, 180_000);
afterAll(() => media.s3.stop());
beforeEach(() => media.reset());

const stored = async (key: string) =>
	media.bucket.open({ key: `files/${key}` });

describe('PUT', () => {
	test('stores the body under a fresh key and answers the key, the type and the size', async () => {
		const bytes = png(500);
		const res = await put(bytes);
		expect(res.status).toBe(200);
		const body = (await res.json()) as {
			key: string;
			contentType: string;
			size: number;
		};
		expect(Object.keys(body).sort()).toEqual(['contentType', 'key', 'size']);
		expect(isMediaKey(body.key)).toBe(true);
		expect(body.contentType).toBe('image/png');
		expect(body.size).toBe(500);
		const opened = await stored(body.key);
		expect(opened?.contentType).toBe('image/png');
		expect(
			new Uint8Array(await new Response(opened?.stream).arrayBuffer()),
		).toEqual(bytes);
	});

	test('what it stored reads back through GET', async () => {
		const bytes = png(300);
		const { key } = (await (await put(bytes)).json()) as { key: string };
		const res = await app.request(`/media/files/${key}`, {
			headers: { 'x-viewer': 'reader' },
		});
		expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes);
	});

	test('two uploads get two keys', async () => {
		const a = (await (await put(png())).json()) as { key: string };
		const b = (await (await put(png())).json()) as { key: string };
		expect(a.key).not.toBe(b.key);
	});

	test('the content type is read without its parameters, in any case', async () => {
		const res = await put(png(), {
			'content-type': 'IMAGE/PNG; charset=binary',
		});
		expect(res.status).toBe(200);
		expect(((await res.json()) as { contentType: string }).contentType).toBe(
			'image/png',
		);
	});

	test('a body that declares its length is streamed to the bucket, not held', async () => {
		let seen: unknown;
		const spy: MediaBucket = {
			...media.bucket,
			put: ((params: { key: string }, body: unknown, options: unknown) => {
				seen = { body, options };
				return media.bucket.put(params, body as never, options as never);
			}) as MediaBucket['put'],
		};
		const res = await put(png(1000), {}, mediaApp(spy));
		expect(res.status).toBe(200);
		const { body, options } = seen as {
			body: unknown;
			options: { size: number; timeoutMs: number };
		};
		expect(body).toBeInstanceOf(ReadableStream);
		expect(options.size).toBe(1000);
		expect(options.timeoutMs).toBe(60_000);
	});

	test("a body of unknown length is held up to the kind's limit and stored whole", async () => {
		const bytes = png(3 * KiB);
		const res = await put(chunked(bytes));
		expect(res.status).toBe(200);
		const body = (await res.json()) as { key: string; size: number };
		expect(body.size).toBe(3 * KiB);
		const opened = await stored(body.key);
		expect(
			new Uint8Array(await new Response(opened?.stream).arrayBuffer()),
		).toEqual(bytes);
	});

	test('the writer may be a streaming client with a first chunk shorter than the signature', async () => {
		const bytes = png(200);
		const res = await put(chunked(bytes, 3));
		expect(res.status).toBe(200);
	});
});

describe('a client that stalls', () => {
	/** Sends a few bytes, then nothing. */
	const trickle = (first: Uint8Array) =>
		new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(first);
			},
			pull: () => new Promise(() => undefined),
		});
	const quick = () => mediaApp(media.bucket, { writeTimeoutMs: 150 });

	test('a chunked body that stops mid-way is refused 408 stalled, and nothing is stored', async () => {
		const res = await put(trickle(png(100)), {}, quick());
		expect(res.status).toBe(408);
		expect(await res.json()).toEqual({ error: 'stalled' });
		expect(await mediaListing()).toEqual([]);
	});

	test('a declared body that stops before its first 16 bytes is refused too', async () => {
		const res = await put(
			trickle(png().slice(0, 4)),
			{ 'content-length': '500' },
			quick(),
		);
		expect(res.status).toBe(408);
		expect(await res.json()).toEqual({ error: 'stalled' });
	});

	test('a declared body that stops once it streams into the bucket is refused 408, and nothing is stored', async () => {
		const res = await put(
			trickle(png(100)),
			{ 'content-length': '500' },
			quick(),
		);
		expect(res.status).toBe(408);
		expect(await res.json()).toEqual({ error: 'stalled' });
		expect(await mediaListing()).toEqual([]);
	});

	test('a slow body that keeps moving is never cut', async () => {
		const bytes = png(60);
		const slow = new ReadableStream<Uint8Array>({
			async pull(controller) {
				for (let i = 0; i < bytes.length; i += 20) {
					await new Promise((resolve) => setTimeout(resolve, 80));
					controller.enqueue(bytes.slice(i, i + 20));
				}
				controller.close();
			},
		});
		const res = await put(slow, {}, quick());
		expect(res.status).toBe(200);
	});
});

describe('callbacks that throw', () => {
	test('authorizeWrite and authorizeRead that throw are not refusals: the app answers 500, nothing is stored', async () => {
		const { alxia } = await import('@softistx/alxia');
		const { defineMediaKind, mediaRoutes } = await import('./index');
		const kind = defineMediaKind({
			name: 'files',
			accept: ['image/png'],
			maxBytes: 100,
			authorizeWrite: () => {
				throw new Error('write check failed');
			},
			authorizeRead: () => {
				throw new Error('read check failed');
			},
		});
		const broken = alxia().plugin(
			mediaRoutes([kind], { bucket: media.bucket }),
		);
		const log = spyOn(console, 'error').mockImplementation(() => undefined);
		const written = await put(png(), {}, broken);
		const read = await broken.request(`/media/files/${crypto.randomUUID()}`);
		log.mockRestore();
		expect(written.status).toBe(500);
		expect(read.status).toBe(500);
		expect(await mediaListing()).toEqual([]);
	});
});

describe('refusals', () => {
	test('403 for a caller who may not write; nothing is stored, nothing is counted', async () => {
		const throttled: string[] = [];
		const spied = mediaApp(media.bucket, {}, { throttled });
		const res = await put(png(), { 'x-viewer': 'reader' }, spied);
		expect(res.status).toBe(403);
		expect(await res.json()).toEqual({ error: 'forbidden' });
		expect(throttled).toEqual([]);
		expect((await media.bucket.open({ key: 'files/x' })) ?? null).toBeNull();
	});

	test('the throttle runs after the permission and before the body is taken', async () => {
		const throttled: string[] = [];
		const bodyUsed: boolean[] = [];
		const spied = mediaApp(media.bucket, {}, { throttled, bodyUsed });
		const res = await put(png(), { 'x-viewer': 'busy' }, spied);
		expect(res.status).toBe(429);
		expect(throttled).toEqual(['busy']);
		expect(bodyUsed).toEqual([false]);
	});

	test('429 with Retry-After when the throttle gives seconds', async () => {
		const res = await put(png(), { 'x-viewer': 'slow' });
		expect(res.status).toBe(429);
		expect(res.headers.get('retry-after')).toBe('7');
		expect(await res.json()).toEqual({ error: 'throttled', retryAfter: 7 });
	});

	test('the throttle comes before the type check', async () => {
		const throttled: string[] = [];
		const spied = mediaApp(media.bucket, {}, { throttled });
		const res = await put(png(), { 'content-type': 'text/html' }, spied);
		expect(res.status).toBe(415);
		expect(throttled).toEqual(['writer']);
	});

	test('415 for a type the kind does not accept, naming the accepted ones', async () => {
		const res = await put('<html>', { 'content-type': 'text/html' });
		expect(res.status).toBe(415);
		expect(await res.json()).toEqual({
			error: 'unsupported_type',
			accept: ['image/png', 'application/pdf'],
		});
	});

	test('415 with no content type at all', async () => {
		const res = await put(png(), { 'content-type': '' });
		expect(res.status).toBe(415);
	});

	test('415 when the bytes are not the declared type, whatever they say', async () => {
		const html = new TextEncoder().encode(
			'<!doctype html><script>alert(1)</script>',
		);
		const asPng = await put(html);
		expect(asPng.status).toBe(415);
		const pngAsPdf = await put(png(), { 'content-type': 'application/pdf' });
		expect(pngAsPdf.status).toBe(415);
		const pdfAsPdf = await put(pdf(), { 'content-type': 'application/pdf' });
		expect(pdfAsPdf.status).toBe(200);
	});

	test("sniff: 'known' checks the types it can and takes the others as declared", async () => {
		const docx =
			'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
		const mixed = alxia()
			.derive(({ request }) => ({ viewer: request.headers.get('x-viewer') }))
			.plugin(
				mediaRoutes(
					[
						defineMediaKind<Viewer>({
							name: 'files',
							accept: ['application/pdf', docx],
							sniff: 'known',
							maxBytes: 4 * KiB,
							authorizeWrite: () => true,
							public: true,
						}),
					],
					{ bucket: media.bucket },
				),
			);
		const html = new TextEncoder().encode('<!doctype html><script>1</script>');
		const pdfAsHtml = await put(
			html,
			{ 'content-type': 'application/pdf' },
			mixed,
		);
		expect(pdfAsHtml.status).toBe(415);
		const pdfOk = await put(
			pdf(),
			{ 'content-type': 'application/pdf' },
			mixed,
		);
		expect(pdfOk.status).toBe(200);
		const word = await put(png(), { 'content-type': docx }, mixed);
		expect(word.status).toBe(200);
	});

	test("accept: '*' stores any type, sniffs the known ones, and serves the unsafe ones as a download", async () => {
		const any = alxia()
			.derive(({ request }) => ({ viewer: request.headers.get('x-viewer') }))
			.plugin(
				mediaRoutes(
					[
						defineMediaKind<Viewer>({
							name: 'files',
							accept: '*',
							maxBytes: 4 * KiB,
							authorizeWrite: () => true,
							public: true,
						}),
					],
					{ bucket: media.bucket },
				),
			);
		const zip = new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3, 4]);
		const stored = await put(zip, { 'content-type': 'application/zip' }, any);
		expect(stored.status).toBe(200);
		const { key: zipKey } = (await stored.json()) as { key: string };
		const zipRead = await any.request(`/media/files/${zipKey}`);
		expect(zipRead.headers.get('content-type')).toBe(
			'application/octet-stream',
		);
		expect(zipRead.headers.get('content-disposition')).toBe('attachment');

		const untyped = await put(zip, { 'content-type': '' }, any);
		expect(untyped.status).toBe(200);

		// A known signature is still checked, a wrong one refused.
		const html = new TextEncoder().encode('<!doctype html><script>1</script>');
		expect(
			(await put(html, { 'content-type': 'application/pdf' }, any)).status,
		).toBe(415);

		// An inline-safe type is served as stored.
		const shown = await put(png(), {}, any);
		const { key: pngKey } = (await shown.json()) as { key: string };
		const pngRead = await any.request(`/media/files/${pngKey}`);
		expect(pngRead.headers.get('content-type')).toBe('image/png');
		expect(pngRead.headers.get('content-disposition')).toBeNull();
	});

	describe("accept: '*' over HTTP", () => {
		const anyApp = (sniff: boolean | 'known' = true) =>
			alxia()
				.derive(({ request }) => ({ viewer: request.headers.get('x-viewer') }))
				.plugin(
					mediaRoutes(
						[
							defineMediaKind<Viewer>({
								name: 'files',
								accept: '*',
								sniff,
								maxBytes: 4 * KiB,
								authorizeWrite: () => true,
								public: true,
							}),
						],
						{ bucket: media.bucket },
					),
				);
		const body = new TextEncoder().encode('<html><script>1</script></html>');

		test.each([
			'text/html',
			'image/svg+xml',
			'TEXT/HTML; charset=utf-8',
			'image/x+xml',
		])('%s is stored and served as a sandboxed download', async (type) => {
			const target = anyApp();
			const stored = await put(body, { 'content-type': type }, target);
			expect(stored.status).toBe(200);
			const { key: k } = (await stored.json()) as { key: string };
			const res = await target.request(`/media/files/${k}`);
			expect(res.headers.get('content-type')).toBe('application/octet-stream');
			expect(res.headers.get('content-disposition')).toBe('attachment');
			expect(res.headers.get('x-content-type-options')).toBe('nosniff');
			expect(res.headers.get('content-security-policy')).toBe(
				"sandbox; default-src 'none'",
			);
		});

		test('a malformed Content-Type is 415', async () => {
			const res = await put(body, { 'content-type': 'not a type' }, anyApp());
			expect(res.status).toBe(415);
		});

		test('an empty type is stored and served as application/octet-stream', async () => {
			const target = anyApp();
			const stored = await put(body, { 'content-type': '' }, target);
			expect(stored.status).toBe(200);
			expect(
				((await stored.json()) as { contentType: string }).contentType,
			).toBe('application/octet-stream');
			const { key: k } = (await (
				await put(body, { 'content-type': '' }, target)
			).json()) as {
				key: string;
			};
			const res = await target.request(`/media/files/${k}`);
			expect(res.headers.get('content-type')).toBe('application/octet-stream');
			expect(res.headers.get('content-disposition')).toBe('attachment');
		});

		test('sniff: false checks no signature, so a wrong PDF is stored (and served inline)', async () => {
			const target = anyApp(false);
			const res = await put(
				body,
				{ 'content-type': 'application/pdf' },
				target,
			);
			expect(res.status).toBe(200);
		});
	});

	test('413 on a declared length over the limit, with the limit', async () => {
		const res = await put(png(4 * KiB + 1));
		expect(res.status).toBe(413);
		expect(await res.json()).toEqual({ error: 'too_large', limit: 4 * KiB });
	});

	test('the limit itself is allowed, one byte more is not', async () => {
		expect((await put(png(4 * KiB))).status).toBe(200);
		expect((await put(png(4 * KiB + 1))).status).toBe(413);
	});

	test('413 on a body of unknown length that outgrows the limit, as it arrives', async () => {
		let pulled = 0;
		const body = new ReadableStream<Uint8Array>({
			pull(controller) {
				pulled += 1;
				const chunk = png(1 * KiB);
				controller.enqueue(chunk);
				if (pulled > 100) controller.close();
			},
		});
		const res = await put(body);
		expect(res.status).toBe(413);
		expect(pulled).toBeLessThan(10);
	});

	test('400 for an empty body', async () => {
		const none = await put(null);
		expect(none.status).toBe(400);
		expect(await none.json()).toEqual({ error: 'empty_body' });
		const zero = await put(new Uint8Array() as Uint8Array<ArrayBuffer>, {
			'content-length': '0',
		});
		expect(zero.status).toBe(400);
	});

	test('400 for a length that is not a number', async () => {
		const res = await put(png(), { 'content-length': '12abc' });
		expect([400, 413]).toContain(res.status);
	});

	test('a body that ends short of its declared length stores nothing', async () => {
		const res = await put(chunked(png(100)), { 'content-length': '500' });
		expect(res.status).toBe(400);
		expect(await res.json()).toMatchObject({
			error: expect.stringMatching(/size_mismatch|interrupted/),
		});
		expect(await mediaListing()).toEqual([]);
	});

	test('a source that fails part-way stores nothing and is a 400 interrupted', async () => {
		const body = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(png(100));
			},
			pull() {
				throw new Error('client went away');
			},
		});
		const res = await put(body, { 'content-length': '500' });
		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: 'interrupted' });
		expect(await mediaListing()).toEqual([]);
	});

	test('503 when the bucket is down', async () => {
		const { S3Error } = await import('@softistx/s3');
		const down = mediaApp({
			...media.bucket,
			put: () => Promise.reject(new S3Error('TIMEOUT', 'k', 'no answer')),
		} as never);
		const res = await put(png(), {}, down);
		expect(res.status).toBe(503);
		expect(await res.json()).toEqual({ error: 'unavailable' });
	});

	test('a bucket that stalls while the body is ready is 503 unavailable, not 408 stalled', async () => {
		const { S3Error } = await import('@softistx/s3');
		const read: number[] = [];
		const stalling = mediaApp({
			...media.bucket,
			// Like the bucket's idle deadline: it takes a chunk, stops taking
			// more, then aborts, cancelling the source, and answers TIMEOUT.
			put: async (_params: unknown, body: ReadableStream<Uint8Array>) => {
				const reader = body.getReader();
				const step = await reader.read();
				read.push(step.value?.length ?? 0);
				await new Promise((resolve) => setTimeout(resolve, 50));
				await reader.cancel();
				throw new S3Error('TIMEOUT', 'k', 'nothing moved in 50ms');
			},
		} as never);
		// Ten chunks, all ready: the body never waits on the client.
		const res = await put(
			chunked(png(1000)),
			{ 'content-length': '1000' },
			stalling,
		);
		expect(read).toEqual([100]);
		expect(res.status).toBe(503);
		expect(await res.json()).toEqual({ error: 'unavailable' });
	});

	test("a failure that is not a refusal is not swallowed: it reaches the app's error handling", async () => {
		const broken = mediaApp({
			...media.bucket,
			put: () => Promise.reject(new Error('boom')),
		} as never);
		const log = spyOn(console, 'error').mockImplementation(() => undefined);
		const res = await put(png(), {}, broken);
		log.mockRestore();
		expect(res.status).toBe(500);
	});
});

async function mediaListing() {
	const { bindBucket, defineBucket } = await import('@softistx/s3');
	const lister = bindBucket(
		defineBucket({ bucket: 'media-write', key: (p: { key: string }) => p.key }),
		media.s3.options,
	);
	const page = await lister.list();
	return page.items.map((object) => object.key);
}

describe('DELETE', () => {
	const del = (key: string, viewer: string | null = 'owner') =>
		app.request(`/media/files/${key}`, {
			method: 'DELETE',
			headers: viewer === null ? {} : { 'x-viewer': viewer },
		});

	test('removes the file and its sizes, and answers 204', async () => {
		const { key } = (await (await put(png())).json()) as { key: string };
		await media.bucket.put({ key: `files/${key}/thumb` }, png(10), {
			type: 'image/png',
		});
		const res = await del(key);
		expect(res.status).toBe(204);
		expect(await mediaListing()).toEqual([]);
	});

	test('is idempotent', async () => {
		expect((await del(newKey())).status).toBe(204);
	});

	test('403 for a caller who may not, 404 for a key that is not one', async () => {
		const { key } = (await (await put(png())).json()) as { key: string };
		expect((await del(key, 'writer')).status).toBe(403);
		expect((await del('nope')).status).toBe(404);
		expect(await mediaListing()).toEqual([`files/${key}`]);
	});

	test('a kind with no authorizeDelete has no DELETE route', async () => {
		const res = await app.request(`/media/avatars/${newKey()}`, {
			method: 'DELETE',
			headers: { 'x-viewer': 'owner' },
		});
		expect(res.status).toBe(405);
	});
});

const newKey = () => crypto.randomUUID();
