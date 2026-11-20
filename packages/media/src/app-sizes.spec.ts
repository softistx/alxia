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
import { defineMediaKind, mediaRoutes } from './index';
import { mediaPlace, newMediaKey } from './key';

let media: TestMedia;
let app: ReturnType<typeof build>;
const key = newMediaKey();
const zip = new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3]);
const thumb = png(200) as Uint8Array<ArrayBuffer>;

const build = (bucket: TestMedia['bucket']) => {
	const files = defineMediaKind<{ viewer: string | null }>({
		name: 'files',
		accept: '*',
		maxBytes: 4096,
		sizes: ['thumb', 'preview'],
		cacheControl: 'private, no-cache',
		authorizeWrite: ({ viewer }) => viewer !== null,
		authorizeRead: ({ viewer }) => viewer === 'reader',
		authorizeDelete: ({ viewer }) => viewer === 'reader',
	});
	return alxia()
		.derive(({ request }) => ({ viewer: request.headers.get('x-viewer') }))
		.plugin(mediaRoutes([files], { bucket, prefix: '/media' }));
};
const as = (viewer: string) => ({ headers: { 'x-viewer': viewer } });
const place = mediaPlace('files', '');

beforeAll(async () => {
	media = await startMedia('media-app-sizes');
	app = build(media.bucket);
}, 180_000);
afterAll(() => media.s3.stop());
beforeEach(async () => {
	await media.reset();
	await media.bucket.put({ key: place(key) }, zip, {
		type: 'application/zip',
	});
});

describe('app-written sizes on an accept: "*" kind', () => {
	test('serves a size the app wrote, with the stored type and ETag', async () => {
		await media.bucket.put({ key: place(key, 'thumb') }, thumb, {
			type: 'image/png',
		});
		const res = await app.request(`/media/files/${key}/thumb`, as('reader'));
		expect(res.status).toBe(200);
		expect(res.headers.get('content-type')).toBe('image/png');
		expect(res.headers.get('etag')).toMatch(/^"?[0-9a-f]+/);
		expect(res.headers.get('cache-control')).toBe('private, no-cache');
		expect(new Uint8Array(await res.arrayBuffer())).toEqual(thumb);
		const again = await app.request(`/media/files/${key}/thumb`, {
			headers: {
				'x-viewer': 'reader',
				'if-none-match': res.headers.get('etag') ?? '',
			},
		});
		expect(again.status).toBe(304);
	});

	test('runs the same authorizeRead as the original', async () => {
		await media.bucket.put({ key: place(key, 'thumb') }, thumb, {
			type: 'image/png',
		});
		const res = await app.request(`/media/files/${key}/thumb`, as('other'));
		expect(res.status).toBe(404);
	});

	test('a declared size not written yet is a 404, an undeclared one too', async () => {
		expect(
			(await app.request(`/media/files/${key}/preview`, as('reader'))).status,
		).toBe(404);
		await media.bucket.put({ key: place(key, 'huge') }, thumb, {
			type: 'image/png',
		});
		expect(
			(await app.request(`/media/files/${key}/huge`, as('reader'))).status,
		).toBe(404);
	});

	test('deleting the original deletes its declared sizes', async () => {
		await media.bucket.put({ key: place(key, 'thumb') }, thumb, {
			type: 'image/png',
		});
		const res = await app.request(`/media/files/${key}`, {
			method: 'DELETE',
			...as('reader'),
		});
		expect(res.status).toBe(204);
		expect(
			await media.bucket.open({ key: place(key, 'thumb') }),
		).toBeUndefined();
		expect(await media.bucket.open({ key: place(key) })).toBeUndefined();
	});

	test('a stored type that is not inline-safe is a download', async () => {
		await media.bucket.put({ key: place(key, 'preview') }, zip, {
			type: 'application/zip',
		});
		const res = await app.request(`/media/files/${key}/preview`, as('reader'));
		expect(res.status).toBe(200);
		expect(res.headers.get('content-type')).toBe('application/octet-stream');
		expect(res.headers.get('content-disposition')).toBe('attachment');
	});
});
