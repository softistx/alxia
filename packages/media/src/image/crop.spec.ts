import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { described, picture } from '../../test/image';
import { memoryBucket } from '../../test/memory';
import { defineMediaKind } from '../kind';
import { mediaRoutes } from '../routes';
import { type ImageRenditionOptions, withImageRendition } from '.';

function build(
	options: Partial<ImageRenditionOptions> = {},
	keepOriginal = true,
	minSide: number | null = 40,
) {
	const bucket = memoryBucket();
	const logos = defineMediaKind({
		name: 'logos',
		accept: ['image/png'],
		maxBytes: 1024 * 1024,
		authorizeWrite: () => true,
		public: true,
		keepOriginal,
		...withImageRendition({
			sizes: [32],
			...(minSide !== null && { minSide }),
			...options,
		}),
	});
	return { app: alxia().plugin(mediaRoutes([logos], { bucket })), bucket };
}

const upload = async (
	app: ReturnType<typeof build>['app'],
	query: string,
	bytes?: Uint8Array<ArrayBuffer>,
) => {
	const body = bytes ?? (await picture(120, 60));
	return app.request(`/media/logos${query}`, {
		method: 'PUT',
		body,
		headers: {
			'content-type': 'image/png',
			'content-length': String(body.length),
		},
	});
};

const rendition = (bucket: ReturnType<typeof build>['bucket'], key: string) =>
	bucket.objects.get(`logos/${key}/32`)?.bytes ?? new Uint8Array();

describe('crop', () => {
	test('"query" crops the square the query names, instead of the centre', async () => {
		const { app, bucket } = build({ crop: 'query' });
		const centred = (await (await upload(app, '')).json()) as { key: string };
		const cropped = (await (await upload(app, '?x=0&y=0&size=50')).json()) as {
			key: string;
		};
		const a = rendition(bucket, centred.key);
		const b = rendition(bucket, cropped.key);
		expect(await described(b)).toMatchObject({ width: 32, height: 32 });
		expect(Buffer.from(a).equals(Buffer.from(b))).toBe(false);
	});

	test('without the option the query is ignored (default unchanged)', async () => {
		const { app, bucket } = build();
		const plain = (await (await upload(app, '')).json()) as { key: string };
		const asked = (await (await upload(app, '?x=0&y=0&size=50')).json()) as {
			key: string;
		};
		expect(
			Buffer.from(rendition(bucket, plain.key)).equals(
				Buffer.from(rendition(bucket, asked.key)),
			),
		).toBe(true);
	});

	test.each([
		'?x=0&y=0&size=500',
		'?x=-1&y=0&size=50',
		'?x=0&y=0',
		'?x=a&y=0&size=50',
		'?x=100&y=0&size=50',
	])(
		'a crop that does not fit (%p) is 400 invalid_crop, nothing stored',
		async (query) => {
			const { app, bucket } = build({ crop: 'query' });
			const res = await upload(app, query);
			expect(res.status).toBe(400);
			expect(await res.json()).toEqual({ error: 'invalid_crop' });
			expect(bucket.objects.size).toBe(0);
		},
	);

	test('a function reads the crop from the request', async () => {
		const { app, bucket } = build({
			crop: (request) => {
				const at = Number(new URL(request.url).searchParams.get('at'));
				return Number.isNaN(at) ? undefined : { x: at, y: 0, size: 50 };
			},
		});
		expect((await upload(app, '?at=0')).status).toBe(200);
		expect((await upload(app, '')).status).toBe(200);
		expect((await upload(app, '?at=90')).status).toBe(400);
		expect(bucket.objects.size).toBe(4);
	});

	test('a crop that is neither is refused at declaration', () => {
		expect(() =>
			withImageRendition({ sizes: [32], crop: 'body' as never }),
		).toThrow('crop must be');
	});
});

describe('keepOriginal: false with pictures', () => {
	test('the original (and its metadata) is never written', async () => {
		const { app, bucket } = build({}, false);
		const res = await upload(app, '');
		const { key } = (await res.json()) as { key: string };
		expect(bucket.puts).toEqual([`logos/${key}/32`]);
		expect((await app.request(`/media/logos/${key}`)).status).toBe(404);
		expect((await app.request(`/media/logos/${key}/32`)).status).toBe(200);
	});
});

describe('refusal params', () => {
	test('a picture under minSide is 422 with its min', async () => {
		const { app } = build();
		const res = await upload(app, '', await picture(30, 30));
		expect(res.status).toBe(422);
		expect(await res.json()).toEqual({
			error: 'unprocessable',
			reason: 'dimensions',
			min: 40,
		});
	});

	test('min defaults to the largest size', async () => {
		const { app } = build({}, true, null);
		const res = await upload(app, '', await picture(20, 20));
		expect(await res.json()).toMatchObject({ reason: 'dimensions', min: 32 });
	});
});

describe('quality', () => {
	test('with format png is a TypeError at declaration', () => {
		expect(() => withImageRendition({ sizes: [32], quality: 80 })).toThrow(
			'quality is the WebP quality',
		);
		expect(() =>
			withImageRendition({ sizes: [32], format: 'webp', quality: 80 }),
		).not.toThrow();
	});
});

describe('crop with enlarge: false', () => {
	test('a crop of size 0 is 400 invalid_crop, not 422, nothing stored', async () => {
		const { app, bucket } = build({ crop: 'query', enlarge: false });
		const res = await upload(app, '?x=0&y=0&size=0');
		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: 'invalid_crop' });
		expect(bucket.objects.size).toBe(0);
	});

	test.each([1.5, -1, Number.NaN])(
		'a crop function giving a size of %p is 400 invalid_crop',
		async (size) => {
			const { app } = build({
				crop: () => ({ x: 0, y: 0, size }),
				enlarge: false,
			});
			expect((await upload(app, '')).status).toBe(400);
		},
	);
});
