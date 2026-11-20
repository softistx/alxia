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
	media = await startMedia('media-thumb');
}, 180_000);
afterAll(() => media.s3.stop());
beforeEach(() => media.reset());

function app(rendition: ReturnType<typeof withImageRendition>) {
	const shots = defineMediaKind({
		name: 'shots',
		accept: ['image/png'],
		maxBytes: 8 * 1024 * 1024,
		authorizeWrite: () => true,
		authorizeRead: () => true,
		...rendition,
	});
	const routes = alxia().plugin(mediaRoutes([shots], { bucket: media.bucket }));
	const sized = async (bytes: Uint8Array<ArrayBuffer>, size: string) => {
		const res = await routes.request('/media/shots', {
			method: 'PUT',
			body: bytes,
			headers: {
				'content-type': 'image/png',
				'content-length': String(bytes.length),
			},
		});
		const { key } = (await res.json()) as { key: string };
		const got = await routes.request(`/media/shots/${key}/${size}`);
		return {
			status: got.status,
			bytes: new Uint8Array(await got.arrayBuffer()),
		};
	};
	return { sized };
}

describe('enlarge: false', () => {
	test('a 20x20 picture gets a 20x20 thumbnail, not 256x256', async () => {
		const { sized } = app(
			withImageRendition({ sizes: [256], minSide: 16, enlarge: false }),
		);
		const { status, bytes } = await sized(await picture(20, 20), '256');
		expect(status).toBe(200);
		expect(await described(bytes)).toMatchObject({ width: 20, height: 20 });
	});

	test('a large picture is still a centred square of the size', async () => {
		const { sized } = app(withImageRendition({ sizes: [64], enlarge: false }));
		const { bytes } = await sized(await picture(200, 100), '64');
		expect(await described(bytes)).toMatchObject({ width: 64, height: 64 });
	});

	test('a non-square small picture is cropped to its short side', async () => {
		const { sized } = app(
			withImageRendition({ sizes: [256], minSide: 10, enlarge: false }),
		);
		const { bytes } = await sized(await picture(40, 20), '256');
		expect(await described(bytes)).toMatchObject({ width: 20, height: 20 });
	});

	test('minSide still refuses a picture that is too small', async () => {
		const { sized } = app(
			withImageRendition({ sizes: [256], minSide: 32, enlarge: false }),
		);
		expect((await sized(await picture(20, 20), '256')).status).toBe(404);
	});
});

describe("fit: 'inside'", () => {
	test('keeps the aspect ratio inside the square and never enlarges', async () => {
		const { sized } = app(withImageRendition({ sizes: [100], fit: 'inside' }));
		const big = await sized(await picture(400, 200), '100');
		expect(await described(big.bytes)).toMatchObject({
			width: 100,
			height: 50,
		});
		const small = await sized(await picture(60, 30), '100');
		expect(await described(small.bytes)).toMatchObject({
			width: 60,
			height: 30,
		});
	});

	test('refuses a bad fit, and a crop beside it', () => {
		expect(() =>
			withImageRendition({ sizes: [8], fit: 'cover2' as never }),
		).toThrow(TypeError);
		expect(() =>
			withImageRendition({ sizes: [8], fit: 'inside', crop: 'query' }),
		).toThrow(TypeError);
		expect(() =>
			withImageRendition({ sizes: [8], enlarge: 'no' as never }),
		).toThrow(TypeError);
	});
});
