/** The `renditions` hook of a kind: what an upload stores beside the file. */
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
import type { MediaBucket } from './bucket';
import { defineMediaKind, type MediaKindInput } from './kind';
import { MediaRefusal } from './refusal';
import type { MediaFile, MediaRenditions } from './rendition';
import { mediaRoutes } from './routes';

let media: TestMedia;
let seen: MediaFile[];

beforeAll(async () => {
	media = await startMedia('media-rendition');
}, 180_000);
afterAll(() => media.s3.stop());
beforeEach(async () => {
	seen = [];
	await media.reset();
});

const base = {
	name: 'files',
	accept: ['image/png'],
	maxBytes: 4096,
	authorizeWrite: () => true,
	authorizeRead: () => true,
} satisfies MediaKindInput;

function appWith(
	make: MediaRenditions['make'],
	sizes = ['thumb'],
	bucket: MediaBucket = media.bucket,
) {
	const kind = defineMediaKind({
		...base,
		sizes,
		renditions: {
			types: ['text/plain'],
			make: (file) => {
				seen.push(file);
				return make(file);
			},
		},
	});
	return alxia().plugin(mediaRoutes([kind], { bucket }));
}

const put = (app: ReturnType<typeof appWith>, bytes = png(300)) =>
	app.request('/media/files', {
		method: 'PUT',
		body: bytes,
		headers: {
			'content-type': 'image/png',
			'content-length': String(bytes.length),
		},
	});

const stored = (key: string) => media.bucket.open({ key });

describe('renditions', () => {
	test('make is given the stored file, and what it makes is served at /<size>', async () => {
		const bytes = png(300);
		const app = appWith(async () => [
			{
				size: 'thumb',
				contentType: 'text/plain',
				bytes: new TextEncoder().encode('small'),
			},
		]);
		const res = await put(app, bytes);
		const { key } = (await res.json()) as { key: string };
		expect(seen).toEqual([
			{ key, contentType: 'image/png', bytes, request: expect.any(Request) },
		]);
		const thumb = await app.request(`/media/files/${key}/thumb`);
		expect(thumb.headers.get('content-type')).toBe('text/plain');
		expect(await thumb.text()).toBe('small');
	});

	test('a refusal from make answers it, and removes the file', async () => {
		const app = appWith(async () => {
			throw new MediaRefusal('unprocessable', { reason: 'decode' });
		});
		const res = await put(app);
		expect(res.status).toBe(422);
		expect(res.headers.get('cache-control')).toBe('no-store');
		const key = seen[0]?.key ?? '';
		expect(await stored(`files/${key}`)).toBeUndefined();
	});

	test('a size the kind does not list is the app’s error, and removes what was stored', async () => {
		const made = (size: string) => ({
			size,
			contentType: 'text/plain',
			bytes: new Uint8Array([1]),
		});
		const app = appWith(async () => [made('thumb'), made('huge')]);
		const res = await put(app);
		expect(res.status).toBe(500);
		const key = seen[0]?.key ?? '';
		expect(await stored(`files/${key}`)).toBeUndefined();
		expect(await stored(`files/${key}/thumb`)).toBeUndefined();
	});

	test('a type renditions.types does not list is the app’s error', async () => {
		const app = appWith(async () => [
			{ size: 'thumb', contentType: 'image/gif', bytes: new Uint8Array([1]) },
		]);
		expect((await put(app)).status).toBe(500);
		const key = seen[0]?.key ?? '';
		expect(await stored(`files/${key}`)).toBeUndefined();
	});
});

describe('a rendition that fails half way', () => {
	const text = (size: string) => ({
		size,
		contentType: 'text/plain',
		bytes: new TextEncoder().encode(size),
	});

	/** The bucket, whose `put` number `failing` (the original is 1) rejects. */
	const failingAt = (failing: number): MediaBucket => {
		let puts = 0;
		return {
			open: (params, options) => media.bucket.open(params, options),
			delete: (params, options) => media.bucket.delete(params, options),
			put: (params, body, options) => {
				puts += 1;
				if (puts === failing) {
					return Promise.reject(new Error('the bucket refused the put'));
				}
				return media.bucket.put(params, body as never, options as never);
			},
		};
	};

	test('a second size whose put rejects removes the file and the first size', async () => {
		const app = appWith(
			async () => [text('small'), text('large')],
			['small', 'large'],
			failingAt(3),
		);
		const res = await put(app);
		expect([500, 503]).toContain(res.status);
		const key = seen[0]?.key ?? '';
		expect(await stored(`files/${key}`)).toBeUndefined();
		expect(await stored(`files/${key}/small`)).toBeUndefined();
		expect(await stored(`files/${key}/large`)).toBeUndefined();
	});

	test('a make that rejects with a plain Error is a 500, and removes the file', async () => {
		const app = appWith(async () => {
			throw new Error('make broke');
		});
		expect((await put(app)).status).toBe(500);
		const key = seen[0]?.key ?? '';
		expect(await stored(`files/${key}`)).toBeUndefined();
	});

	test('an unsupported_type from make names the kind’s accept', async () => {
		const app = appWith(async () => {
			throw new MediaRefusal('unsupported_type');
		});
		const res = await put(app);
		expect(res.status).toBe(415);
		expect(await res.json()).toEqual({
			error: 'unsupported_type',
			accept: ['image/png'],
		});
		const key = seen[0]?.key ?? '';
		expect(await stored(`files/${key}`)).toBeUndefined();
	});

	test('a size make leaves out is not stored, and is a 404', async () => {
		const app = appWith(async () => [text('small')], ['small', 'large']);
		const { key } = (await (await put(app)).json()) as { key: string };
		expect((await app.request(`/media/files/${key}/small`)).status).toBe(200);
		expect((await app.request(`/media/files/${key}/large`)).status).toBe(404);
	});
});

describe('defineMediaKind with renditions', () => {
	const renditions = { types: ['image/png'], make: async () => [] };

	test('needs sizes to name what it makes', () => {
		expect(() => defineMediaKind({ ...base, renditions })).toThrow(
			'defineMediaKind("files"): renditions needs sizes, the names of what it makes',
		);
	});

	test('needs exact types', () => {
		expect(() =>
			defineMediaKind({
				...base,
				sizes: ['thumb'],
				renditions: { ...renditions, types: ['image/*'] },
			}),
		).toThrow(
			'defineMediaKind("files"): renditions type "image/*" is not an exact content type',
		);
		expect(() =>
			defineMediaKind({
				...base,
				sizes: ['thumb'],
				renditions: { ...renditions, types: [] },
			}),
		).toThrow('defineMediaKind("files"): renditions lists no content type');
	});

	test('is kept on the kind', () => {
		const kind = defineMediaKind({ ...base, sizes: ['thumb'], renditions });
		expect(kind.renditions?.types).toEqual(['image/png']);
		expect(defineMediaKind(base).renditions).toBeUndefined();
	});
});
