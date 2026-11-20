import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
} from 'bun:test';
import { alxia } from '@softistx/alxia';
import { described, picture } from '../../test/image';
import { startMedia, type TestMedia } from '../../test/s3';
import { defineMediaKind } from '../kind';
import { mediaRoutes } from '../routes';
import { withImageRendition } from '.';

let media: TestMedia;
beforeAll(async () => {
	media = await startMedia('media-inside');
}, 180_000);
afterAll(() => media.s3.stop());
beforeEach(() => media.reset());

/** `bytes` (a PNG) with an `eXIf` chunk holding a GPS tag, after its header. */
function withGps(bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
	const data = new TextEncoder().encode('MM\0*\0\0\0\b GPSLatitude 45.5');
	const chunk = new Uint8Array(12 + data.length);
	const view = new DataView(chunk.buffer);
	view.setUint32(0, data.length);
	chunk.set(new TextEncoder().encode('eXIf'), 4);
	chunk.set(data, 8);
	view.setUint32(
		8 + data.length,
		Bun.hash.crc32(chunk.subarray(4, 8 + data.length)),
	);
	const at = 33; // after the signature and the 25-byte IHDR chunk
	const out = new Uint8Array(bytes.length + chunk.length);
	out.set(bytes.subarray(0, at));
	out.set(chunk, at);
	out.set(bytes.subarray(at), at + chunk.length);
	return out;
}

const contains = (bytes: Uint8Array, text: string) =>
	Buffer.from(bytes).includes(text);

function app(rendition: ReturnType<typeof withImageRendition>) {
	const shots = defineMediaKind({
		name: 'shots',
		accept: ['image/png', 'image/jpeg'],
		maxBytes: 8 * 1024 * 1024,
		authorizeWrite: () => true,
		authorizeRead: () => true,
		...rendition,
	});
	const routes = alxia().plugin(mediaRoutes([shots], { bucket: media.bucket }));
	const put = async (bytes: Uint8Array<ArrayBuffer>) => {
		const res = await routes.request('/media/shots', {
			method: 'PUT',
			body: bytes,
			headers: {
				'content-type': 'image/png',
				'content-length': String(bytes.length),
			},
		});
		return ((await res.json()) as { key: string }).key;
	};
	const get = async (path: string) => {
		const res = await routes.request(`/media/shots/${path}`);
		return { res, bytes: new Uint8Array(await res.arrayBuffer()) };
	};
	return { put, get };
}

describe("full: { fit: 'inside' }", () => {
	test('a 2880x1800 PNG with GPS EXIF becomes a 2560x1600 WebP with no metadata', async () => {
		const original = withGps(await picture(2880, 1800));
		expect(contains(original, 'GPSLatitude')).toBe(true);
		const { put, get } = app(
			withImageRendition({
				format: 'webp',
				full: { fit: 'inside', maxSide: 2560 },
			}),
		);
		const key = await put(original);
		const { res, bytes } = await get(`${key}/full`);
		expect(res.status).toBe(200);
		expect(res.headers.get('content-type')).toBe('image/webp');
		expect(await described(bytes)).toEqual({
			format: 'webp',
			width: 2560,
			height: 1600,
		});
		expect(contains(bytes, 'GPSLatitude')).toBe(false);
		expect(contains(bytes, 'EXIF')).toBe(false);
	});

	test('never enlarges a picture smaller than maxSide', async () => {
		const { put, get } = app(
			withImageRendition({ full: { fit: 'inside', maxSide: 1000 } }),
		);
		const key = await put(await picture(300, 200));
		const { res, bytes } = await get(`${key}/full`);
		expect(res.headers.get('content-type')).toBe('image/png');
		expect(await described(bytes)).toEqual({
			format: 'png',
			width: 300,
			height: 200,
		});
	});

	test('a portrait picture is bounded on its height', async () => {
		const { put, get } = app(
			withImageRendition({ full: { fit: 'inside', maxSide: 100 } }),
		);
		const key = await put(await picture(200, 400));
		const { bytes } = await get(`${key}/full`);
		expect(await described(bytes)).toMatchObject({ width: 50, height: 100 });
	});

	test('comes beside the square sizes', async () => {
		const { put, get } = app(
			withImageRendition({
				sizes: [32],
				full: { fit: 'inside', maxSide: 120 },
			}),
		);
		const key = await put(await picture(300, 200));
		expect(await described((await get(`${key}/32`)).bytes)).toMatchObject({
			width: 32,
			height: 32,
		});
		expect(await described((await get(`${key}/full`)).bytes)).toMatchObject({
			width: 120,
			height: 80,
		});
	});

	test('is declared with its size and checked', () => {
		expect(
			withImageRendition({ sizes: [64], full: { fit: 'inside', maxSide: 9 } })
				.sizes,
		).toEqual(['64', 'full']);
		expect(() => withImageRendition({})).toThrow(TypeError);
		expect(() => withImageRendition({ sizes: [] })).toThrow(TypeError);
		for (const maxSide of [0, 1.5, 8193]) {
			expect(() =>
				withImageRendition({ full: { fit: 'inside', maxSide } }),
			).toThrow(TypeError);
		}
		expect(() =>
			withImageRendition({ full: { fit: 'cover' as never, maxSide: 10 } }),
		).toThrow(TypeError);
	});

	test('keyExtension ends the full key too', () => {
		expect(
			withImageRendition({
				full: { fit: 'inside', maxSide: 10 },
				keyExtension: true,
			}).renditions.keyExtension,
		).toBe('png');
	});
});
