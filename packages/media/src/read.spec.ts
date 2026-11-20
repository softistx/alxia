import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
} from 'bun:test';
import { mediaApp } from '../test/app';
import { pdf, png, startMedia, type TestMedia } from '../test/s3';
import { newMediaKey } from './key';

let media: TestMedia;
let app: ReturnType<typeof mediaApp>;
const key = newMediaKey();
const bytes = png(1000) as Uint8Array<ArrayBuffer>;

const as = (viewer: string | null, headers: Record<string, string> = {}) => ({
	headers: { ...(viewer === null ? {} : { 'x-viewer': viewer }), ...headers },
});

beforeAll(async () => {
	media = await startMedia('media-read');
	app = mediaApp(media.bucket);
}, 180_000);
afterAll(() => media.s3.stop());
beforeEach(async () => {
	await media.reset();
	await media.bucket.put({ key: `files/${key}` }, bytes, { type: 'image/png' });
});

describe('GET a file', () => {
	test('streams the bytes with the type, the length and the headers', async () => {
		const res = await app.request(`/media/files/${key}`, as('reader'));
		expect(res.status).toBe(200);
		expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes);
		expect(res.headers.get('content-type')).toBe('image/png');
		expect(res.headers.get('content-length')).toBe('1000');
		expect(res.headers.get('cache-control')).toBe(
			'private, max-age=31536000, immutable',
		);
		expect(res.headers.get('x-content-type-options')).toBe('nosniff');
		expect(res.headers.get('cross-origin-resource-policy')).toBe('same-origin');
		expect(res.headers.get('content-security-policy')).toBe(
			"sandbox; default-src 'none'",
		);
		expect(res.headers.get('accept-ranges')).toBe('bytes');
		expect(res.headers.get('etag')).toMatch(/^"?[0-9a-f]+/);
		expect(res.headers.get('content-disposition')).toBeNull();
	});

	test('HEAD answers the headers without a body', async () => {
		const res = await app.request(`/media/files/${key}`, {
			method: 'HEAD',
			...as('reader'),
		});
		expect(res.status).toBe(200);
		expect(res.headers.get('content-length')).toBe('1000');
		expect(await res.text()).toBe('');
	});

	test('a PDF is shown inline', async () => {
		const pdfKey = newMediaKey();
		await media.bucket.put({ key: `files/${pdfKey}` }, pdf(), {
			type: 'application/pdf',
		});
		const res = await app.request(`/media/files/${pdfKey}`, as('reader'));
		expect(res.headers.get('content-type')).toBe('application/pdf');
		expect(res.headers.get('content-disposition')).toBe('inline');
	});

	test('a stored type the kind does not accept is downloaded as bytes', async () => {
		const oddKey = newMediaKey();
		await media.bucket.put({ key: `files/${oddKey}` }, 'x', {
			type: 'text/html',
		});
		const res = await app.request(`/media/files/${oddKey}`, as('reader'));
		expect(res.headers.get('content-type')).toBe('application/octet-stream');
		expect(res.headers.get('content-disposition')).toBe('attachment');
	});

	test('a kind with a single type serves it only for an object stored without a type', async () => {
		const html = newMediaKey();
		await media.bucket.put({ key: `avatars/${html}` }, 'x', {
			type: 'text/html',
		});
		const other = await app.request(`/media/avatars/${html}`);
		expect(other.headers.get('content-type')).toBe('application/octet-stream');
		expect(other.headers.get('content-disposition')).toBe('attachment');
		const bare = newMediaKey();
		await media.bucket.put({ key: `avatars/${bare}` }, png(10));
		const res = await app.request(`/media/avatars/${bare}`);
		expect(res.headers.get('content-type')).toBe('image/png');
	});

	test('a public kind is public and readable cross-origin, with no viewer', async () => {
		const id = newMediaKey();
		await media.bucket.put({ key: `avatars/${id}` }, png(10), {
			type: 'image/png',
		});
		const res = await app.request(`/media/avatars/${id}`);
		expect(res.status).toBe(200);
		expect(res.headers.get('cache-control')).toBe(
			'public, max-age=31536000, immutable',
		);
		expect(res.headers.get('cross-origin-resource-policy')).toBe(
			'cross-origin',
		);
	});

	test('a named size is read from beside the file', async () => {
		await media.bucket.put({ key: `files/${key}/thumb` }, png(20), {
			type: 'image/png',
		});
		const res = await app.request(`/media/files/${key}/thumb`, as('reader'));
		expect(res.status).toBe(200);
		expect(res.headers.get('content-length')).toBe('20');
		expect(
			(await app.request(`/media/files/${key}/huge`, as('reader'))).status,
		).toBe(404);
	});
});

describe('auth and 404s', () => {
	test('no viewer, or a refused one: 404, the answer for a file that is not there', async () => {
		const missing = await app.request(
			`/media/files/${newMediaKey()}`,
			as('reader'),
		);
		for (const viewer of [null, 'blocked']) {
			const res = await app.request(`/media/files/${key}`, as(viewer));
			expect(res.status).toBe(404);
			expect(await res.json()).toEqual(await missing.clone().json());
		}
		expect(missing.status).toBe(404);
	});

	test('the refusal is not cached', async () => {
		const res = await app.request(`/media/files/${key}`, as(null));
		expect(res.headers.get('cache-control')).toBe('no-store');
	});

	test('a key that is not a key never reaches the bucket nor the check', async () => {
		const seen: string[] = [];
		const spied = mediaApp(media.bucket, {}, { denied: seen });
		for (const bad of [
			'nope',
			'..%2F..%2Fsecret',
			key.toUpperCase(),
			`${key}.png`,
		]) {
			const res = await spied.request(`/media/files/${bad}`, as('reader'));
			expect(res.status).toBe(404);
		}
		expect(seen).toEqual([]);
	});

	test('authorizeRead is given the key', async () => {
		const seen: string[] = [];
		const spied = mediaApp(media.bucket, {}, { denied: seen });
		await spied.request(`/media/files/${key}`, as('reader'));
		expect(seen).toEqual([key]);
	});

	test('the error format of the app: a problem when it asks for them', async () => {
		const { alxia } = await import('@softistx/alxia');
		const { defineMediaKind, mediaRoutes } = await import('./index');
		const kind = defineMediaKind({
			name: 'files',
			accept: ['image/png'],
			maxBytes: 10,
			authorizeWrite: () => true,
			authorizeRead: () => false,
		});
		const problem = alxia({ errors: 'problem' }).plugin(
			mediaRoutes([kind], { bucket: media.bucket }),
		);
		const res = await problem.request(`/media/files/${key}`);
		expect(res.status).toBe(404);
		expect(res.headers.get('content-type')).toContain(
			'application/problem+json',
		);
		expect(await res.json()).toMatchObject({
			status: 404,
			type: 'urn:alxia:media:not-found',
		});
	});

	test("the refusal option answers in the app's format", async () => {
		const { alxia } = await import('@softistx/alxia');
		const { defineMediaKind, mediaRoutes } = await import('./index');
		const kind = defineMediaKind({
			name: 'files',
			accept: ['image/png'],
			maxBytes: 10,
			authorizeWrite: () => true,
			authorizeRead: () => false,
		});
		const own = alxia().plugin(
			mediaRoutes([kind], {
				bucket: media.bucket,
				refusal: (refusal, ctx) =>
					ctx.reply(refusal.status as 404, {
						errors: [{ code: `media.${refusal.code}` }],
					}),
			}),
		);
		const res = await own.request(`/media/files/${key}`);
		expect(res.status).toBe(404);
		expect(await res.json()).toEqual({ errors: [{ code: 'media.not_found' }] });
	});
});

describe('ETag and 304', () => {
	test('If-None-Match with the ETag answers 304 and no body', async () => {
		const first = await app.request(`/media/files/${key}`, as('reader'));
		const etag = first.headers.get('etag') as string;
		await first.arrayBuffer();
		for (const header of [etag, `W/${etag}`, `"zzz", ${etag}`, '*']) {
			const res = await app.request(
				`/media/files/${key}`,
				as('reader', { 'if-none-match': header }),
			);
			expect(res.status).toBe(304);
			expect(await res.text()).toBe('');
			expect(res.headers.get('etag')).toBe(etag);
			expect(res.headers.get('cache-control')).toBe(
				'private, max-age=31536000, immutable',
			);
		}
	});

	test('another ETag is a 200', async () => {
		const res = await app.request(
			`/media/files/${key}`,
			as('reader', { 'if-none-match': '"other"' }),
		);
		expect(res.status).toBe(200);
		await res.arrayBuffer();
	});

	test('a refused reader gets 404 even with the right ETag', async () => {
		const first = await app.request(`/media/files/${key}`, as('reader'));
		const etag = first.headers.get('etag') as string;
		await first.arrayBuffer();
		const res = await app.request(
			`/media/files/${key}`,
			as('blocked', { 'if-none-match': etag }),
		);
		expect(res.status).toBe(404);
	});
});

describe('Range', () => {
	const range = (value: string, extra: Record<string, string> = {}) =>
		app.request(
			`/media/files/${key}`,
			as('reader', { range: value, ...extra }),
		);

	test('bytes=a-b is a 206 of those bytes', async () => {
		const res = await range('bytes=10-19');
		expect(res.status).toBe(206);
		expect(res.headers.get('content-range')).toBe('bytes 10-19/1000');
		expect(res.headers.get('content-length')).toBe('10');
		expect(res.headers.get('accept-ranges')).toBe('bytes');
		expect(new Uint8Array(await res.arrayBuffer())).toEqual(
			bytes.slice(10, 20),
		);
	});

	test('bytes=0-1 (Safari asks for it first) and an open end', async () => {
		const head = await range('bytes=0-1');
		expect(head.status).toBe(206);
		expect(head.headers.get('content-range')).toBe('bytes 0-1/1000');
		await head.arrayBuffer();
		const tail = await range('bytes=990-');
		expect(tail.headers.get('content-range')).toBe('bytes 990-999/1000');
		expect(new Uint8Array(await tail.arrayBuffer())).toEqual(bytes.slice(990));
	});

	test('a suffix, and an end past the file', async () => {
		const suffix = await range('bytes=-5');
		expect(suffix.status).toBe(206);
		expect(suffix.headers.get('content-range')).toBe('bytes 995-999/1000');
		expect(new Uint8Array(await suffix.arrayBuffer())).toEqual(
			bytes.slice(995),
		);
		const past = await range('bytes=900-5000');
		expect(past.headers.get('content-range')).toBe('bytes 900-999/1000');
		await past.arrayBuffer();
	});

	test('a start past the end is a 416 with the size', async () => {
		const res = await range('bytes=5000-');
		expect(res.status).toBe(416);
		expect(res.headers.get('content-range')).toBe('bytes */1000');
		expect(await res.json()).toMatchObject({ error: 'range_not_satisfiable' });
	});

	test('bytes=-0 is a 416 too', async () => {
		const res = await range('bytes=-0');
		expect(res.status).toBe(416);
		expect(res.headers.get('content-range')).toBe('bytes */1000');
	});

	test('several ranges, another unit and a malformed spec: the whole file', async () => {
		for (const value of [
			'bytes=0-1,5-6',
			'items=0-1',
			'bytes=9-3',
			'bytes=x',
		]) {
			const res = await range(value);
			expect(res.status).toBe(200);
			expect((await res.arrayBuffer()).byteLength).toBe(1000);
		}
	});

	test('a matching ETag beats an unsatisfiable Range: 304, not 416', async () => {
		const first = await app.request(`/media/files/${key}`, as('reader'));
		const etag = first.headers.get('etag') as string;
		await first.arrayBuffer();
		const res = await range('bytes=5000-', { 'if-none-match': etag });
		expect(res.status).toBe(304);
		const suffix = await range('bytes=-0', { 'if-none-match': etag });
		expect(suffix.status).toBe(304);
		const other = await range('bytes=5000-', { 'if-none-match': '"other"' });
		expect(other.status).toBe(416);
	});

	test('If-Range with the ETag keeps the range; another validator serves the whole file', async () => {
		const first = await app.request(`/media/files/${key}`, as('reader'));
		const etag = first.headers.get('etag') as string;
		await first.arrayBuffer();
		const kept = await range('bytes=0-9', { 'if-range': etag });
		expect(kept.status).toBe(206);
		await kept.arrayBuffer();
		const whole = await range('bytes=0-9', { 'if-range': '"stale"' });
		expect(whole.status).toBe(200);
		expect((await whole.arrayBuffer()).byteLength).toBe(1000);
	});

	test('an If-Range that is not the ETag voids an unsatisfiable Range: 200, the whole file (RFC 9110 13.1.5)', async () => {
		const first = await app.request(`/media/files/${key}`, as('reader'));
		const etag = first.headers.get('etag') as string;
		await first.arrayBuffer();
		for (const value of ['bytes=5000-', 'bytes=-0']) {
			const stale = await range(value, { 'if-range': '"stale"' });
			expect(stale.status).toBe(200);
			expect(stale.headers.get('content-range')).toBeNull();
			expect((await stale.arrayBuffer()).byteLength).toBe(1000);
			// The validator holds: the Range stands, and cannot be met.
			const held = await range(value, { 'if-range': etag });
			expect(held.status).toBe(416);
			expect(held.headers.get('content-range')).toBe('bytes */1000');
		}
	});

	test('a matching If-None-Match beats a stale If-Range on an unsatisfiable Range: 304', async () => {
		const first = await app.request(`/media/files/${key}`, as('reader'));
		const etag = first.headers.get('etag') as string;
		await first.arrayBuffer();
		const res = await range('bytes=5000-', {
			'if-none-match': etag,
			'if-range': '"stale"',
		});
		expect(res.status).toBe(304);
	});

	test('a range on a missing or refused file is a 404', async () => {
		const gone = await app.request(
			`/media/files/${newMediaKey()}`,
			as('reader', { range: 'bytes=0-1' }),
		);
		expect(gone.status).toBe(404);
		const denied = await app.request(
			`/media/files/${key}`,
			as('blocked', { range: 'bytes=0-1' }),
		);
		expect(denied.status).toBe(404);
	});
});

describe('a client that leaves', () => {
	test('cancelling a GET mid-stream releases the bucket stream', async () => {
		let released = false;
		const stream = new ReadableStream<Uint8Array>({
			pull: (controller) => controller.enqueue(new Uint8Array(1024)),
			cancel: () => {
				released = true;
			},
		});
		const leaky = mediaApp({
			...media.bucket,
			open: () =>
				Promise.resolve({
					stream,
					size: 10_000_000,
					contentLength: 10_000_000,
					eTag: '"x"',
					contentType: 'image/png',
				}),
		} as never);
		const res = await leaky.request(`/media/files/${key}`, as('reader'));
		expect(res.status).toBe(200);
		const reader = (res.body as ReadableStream<Uint8Array>).getReader();
		await reader.read();
		await reader.cancel();
		await Bun.sleep(20);
		expect(released).toBe(true);
	});
});

describe('the bucket is down', () => {
	test('503 unavailable', async () => {
		const { S3Error } = await import('@softistx/s3');
		const down = mediaApp({
			...media.bucket,
			open: () => Promise.reject(new S3Error('TIMEOUT', 'k', 'no answer')),
		} as never);
		const res = await down.request(`/media/files/${key}`, as('reader'));
		expect(res.status).toBe(503);
		expect(await res.json()).toMatchObject({ error: 'unavailable' });
	});
});
