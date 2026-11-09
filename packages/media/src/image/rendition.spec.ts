import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
} from 'bun:test';
import { alxia } from '@alxia/core';
import { described, picture } from '../../test/image';
import { startMedia, type TestMedia } from '../../test/s3';
import type { MediaBucket } from '../bucket';
import { defineMediaKind, type MediaKindInput } from '../kind';
import { mediaRoutes } from '../routes';
import { withImageRendition } from '.';

let media: TestMedia;
/** Every key the routes put, in order. */
let puts: string[];

beforeAll(async () => {
	media = await startMedia('media-image');
}, 180_000);
afterAll(() => media.s3.stop());
beforeEach(async () => {
	puts = [];
	await media.reset();
});

const recording = (bucket: MediaBucket): MediaBucket => ({
	open: (params, options) => bucket.open(params, options),
	delete: (params, options) => bucket.delete(params, options),
	put: (params, body, options) => {
		puts.push(params.key);
		return bucket.put(params, body as never, options as never);
	},
});

function imageApp() {
	const logos = defineMediaKind({
		name: 'logos',
		accept: ['image/png', 'image/jpeg'],
		maxBytes: 1024 * 1024,
		authorizeWrite: () => true,
		authorizeRead: () => true,
		authorizeDelete: () => true,
		...withImageRendition({ sizes: [128, 32] }),
	});
	const photos = defineMediaKind({
		name: 'photos',
		accept: ['image/jpeg'],
		maxBytes: 1024 * 1024,
		public: true,
		authorizeWrite: () => true,
		...withImageRendition({ sizes: [64], format: 'webp' }),
	});
	const animations = defineMediaKind({
		name: 'animations',
		accept: ['image/gif', 'image/png'],
		maxBytes: 1024 * 1024,
		authorizeWrite: () => true,
		authorizeRead: () => true,
		...withImageRendition({ sizes: [16] }),
	});
	return alxia().plugin(
		mediaRoutes([logos, photos, animations], {
			bucket: recording(media.bucket),
		}),
	);
}

const upload = async (
	bytes: Uint8Array<ArrayBuffer>,
	type = 'image/png',
	kind = 'logos',
) =>
	imageApp().request(`/media/${kind}`, {
		method: 'PUT',
		body: bytes,
		headers: { 'content-type': type, 'content-length': String(bytes.length) },
	});

const keyOf = async (res: Response) =>
	((await res.json()) as { key: string }).key;

const read = (path: string, headers: Record<string, string> = {}) =>
	imageApp().request(`/media/${path}`, { headers });

const bytesOf = async (res: Response) =>
	new Uint8Array(await res.arrayBuffer());

describe('an upload of an image kind', () => {
	test('stores a PNG square per size, served at /<size>', async () => {
		const key = await keyOf(await upload(await picture(300, 200)));
		for (const side of [128, 32]) {
			const res = await read(`logos/${key}/${side}`);
			expect(res.status).toBe(200);
			expect(res.headers.get('content-type')).toBe('image/png');
			expect(await described(await bytesOf(res))).toEqual({
				format: 'png',
				width: side,
				height: side,
			});
		}
	});

	test('keeps the original as it was uploaded', async () => {
		const original = await picture(300, 200);
		const key = await keyOf(await upload(original));
		const res = await read(`logos/${key}`);
		expect(await bytesOf(res)).toEqual(original);
	});

	test('a size the kind does not make is a 404', async () => {
		const key = await keyOf(await upload(await picture(300, 200)));
		expect((await read(`logos/${key}/64`)).status).toBe(404);
	});

	test('a PNG rendition of a JPEG-only kind is served as a PNG', async () => {
		const res = await upload(await picture(200, 150, 'jpeg'), 'image/jpeg');
		const key = await keyOf(res);
		const png = await read(`logos/${key}/32`);
		expect(png.headers.get('content-type')).toBe('image/png');
		expect(png.headers.get('content-disposition')).toBeNull();
	});

	test("format: 'webp' stores WebP squares", async () => {
		const res = await upload(
			await picture(100, 80, 'jpeg'),
			'image/jpeg',
			'photos',
		);
		const key = await keyOf(res);
		const webp = await read(`photos/${key}/64`);
		expect(webp.headers.get('content-type')).toBe('image/webp');
		expect(await described(await bytesOf(webp))).toEqual({
			format: 'webp',
			width: 64,
			height: 64,
		});
	});

	test('each size has its own ETag, and answers 304 to it', async () => {
		const key = await keyOf(await upload(await picture(300, 200)));
		const large = (await read(`logos/${key}/128`)).headers.get('etag');
		const small = (await read(`logos/${key}/32`)).headers.get('etag');
		expect(large).toBeTruthy();
		expect(large).not.toBe(small);
		const again = await read(`logos/${key}/128`, {
			'if-none-match': String(large),
		});
		expect(again.status).toBe(304);
		const other = await read(`logos/${key}/32`, {
			'if-none-match': String(large),
		});
		expect(other.status).toBe(200);
	});

	test('a size answers a Range with 206', async () => {
		const key = await keyOf(await upload(await picture(300, 200)));
		const whole = await bytesOf(await read(`logos/${key}/128`));
		const part = await read(`logos/${key}/128`, { range: 'bytes=0-9' });
		expect(part.status).toBe(206);
		expect(part.headers.get('content-range')).toBe(`bytes 0-9/${whole.length}`);
		expect(await bytesOf(part)).toEqual(whole.slice(0, 10));
	});

	test('DELETE removes the renditions with the file', async () => {
		const key = await keyOf(await upload(await picture(300, 200)));
		const res = await imageApp().request(`/media/logos/${key}`, {
			method: 'DELETE',
		});
		expect(res.status).toBe(204);
		for (const size of ['', '/128', '/32']) {
			expect((await read(`logos/${key}${size}`)).status).toBe(404);
		}
	});
});

describe('an image that cannot be made into its sizes', () => {
	const gone = async () => {
		for (const key of puts) {
			expect(await media.bucket.open({ key })).toBeUndefined();
		}
	};

	test('a damaged picture is 422 unprocessable, and nothing stays stored', async () => {
		const damaged = (await picture(300, 200)).slice(0, 60);
		const res = await upload(damaged);
		expect(res.status).toBe(422);
		expect(await res.json()).toEqual({
			error: 'unprocessable',
			reason: 'decode',
		});
		expect(puts).toHaveLength(1);
		await gone();
	});

	test('a format @softistx/image does not decode is 415 with the kind’s accept', async () => {
		// The first bytes of a GIF pass the sniff; the decoder does not take it.
		const gif = new Uint8Array(64);
		gif.set(new TextEncoder().encode('GIF89a'));
		const res = await upload(gif, 'image/gif', 'animations');
		expect(res.status).toBe(415);
		expect(await res.json()).toEqual({
			error: 'unsupported_type',
			accept: ['image/gif', 'image/png'],
		});
		await gone();
	});

	test('a picture under the largest size is 422 with reason dimensions', async () => {
		const res = await upload(await picture(100, 100));
		expect(res.status).toBe(422);
		expect(await res.json()).toEqual({
			error: 'unprocessable',
			reason: 'dimensions',
			min: 128,
		});
		await gone();
	});
});

describe('withImageRendition', () => {
	test('names each size by its number, and makes the type it says', () => {
		const made = withImageRendition({ sizes: [256, 64] });
		expect(made.sizes).toEqual(['256', '64']);
		expect(made.renditions.types).toEqual(['image/png']);
		expect(
			withImageRendition({ sizes: [64], format: 'webp' }).renditions.types,
		).toEqual(['image/webp']);
	});

	test("throws at declaration on @softistx/image's own option errors", () => {
		expect(() => withImageRendition({ sizes: [64, 64] })).toThrow(
			'sizes must be unique, got [64, 64]',
		);
		expect(() => withImageRendition({ sizes: [] })).toThrow(
			'sizes must be a non-empty array of whole numbers',
		);
	});

	test('throws at declaration on a format it does not make', () => {
		expect(() =>
			withImageRendition({ sizes: [64], format: 'gif' as never }),
		).toThrow(
			'withImageRendition(): format must be "png" or "webp", got "gif"',
		);
	});

	test('its types', () => {
		// Never called: the lines only have to compile, or not.
		const typed = () => {
			// @ts-expect-error sizes are pixels, not names
			withImageRendition({ sizes: ['thumb'] });
			// @ts-expect-error a format it does not make
			withImageRendition({ sizes: [64], format: 'jpeg' });
			// @ts-expect-error sizes are required
			withImageRendition({});
			// @ts-expect-error no option it does not have
			withImageRendition({ sizes: [64], crop: { x: 0, y: 0, size: 64 } });
			const kind: MediaKindInput = {
				name: 'logos',
				accept: ['image/png'],
				maxBytes: 1024,
				authorizeWrite: () => true,
				authorizeRead: () => true,
				...withImageRendition({ sizes: [64] }),
			};
			return kind;
		};
		expect(typed).toBeFunction();
	});
});
