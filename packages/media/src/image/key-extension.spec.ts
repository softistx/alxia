import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { picture } from '../../test/image';
import { memoryBucket } from '../../test/memory';
import { defineMediaKind, mediaPlace, mediaRoutes } from '..';
import { withImageRendition } from '.';

const KEY = '3f2b8c1e-5a47-4d0e-9b6a-1c2d3e4f5a6b';

function setup(keyExtension?: true) {
	const bucket = memoryBucket();
	const avatar = defineMediaKind({
		name: 'avatar',
		accept: ['image/jpeg'],
		maxBytes: 1024 * 1024,
		authorizeWrite: () => true,
		authorizeRead: () => true,
		authorizeDelete: () => true,
		...withImageRendition({
			sizes: [256],
			format: 'webp',
			...(keyExtension && { keyExtension }),
		}),
	});
	const app = alxia().plugin(
		mediaRoutes([avatar], {
			bucket,
			keyPrefix: () => 'items',
		}),
	);
	return { app, bucket };
}

const upload = async (app: ReturnType<typeof setup>['app']) => {
	const bytes = await picture(300, 300, 'jpeg');
	const res = await app.request('/media/avatar', {
		method: 'PUT',
		body: bytes,
		headers: {
			'content-type': 'image/jpeg',
			'content-length': String(bytes.length),
		},
	} as never);
	expect(res.status).toBe(200);
	return ((await res.json()) as { key: string }).key;
};

describe('keyExtension', () => {
	test('reads an existing .../256.webp object', async () => {
		const { app, bucket } = setup(true);
		bucket.objects.set(`items/avatar/${KEY}/256.webp`, {
			bytes: new Uint8Array([1, 2, 3]),
			type: 'image/webp',
		});
		const sized = await app.request(`/media/avatar/${KEY}/256`);
		expect(sized.status).toBe(200);
		expect(sized.headers.get('content-type')).toBe('image/webp');
	});

	test('writes the rendition at .../256.webp', async () => {
		const { app, bucket } = setup(true);
		const key = await upload(app);
		expect(bucket.puts).toContain(`items/avatar/${key}`);
		expect(bucket.puts).toContain(`items/avatar/${key}/256.webp`);
		expect(bucket.puts).not.toContain(`items/avatar/${key}/256`);
	});

	test('deletes the .../256.webp object with the file', async () => {
		const { app, bucket } = setup(true);
		const key = await upload(app);
		const res = await app.request(`/media/avatar/${key}`, { method: 'DELETE' });
		expect(res.status).toBe(204);
		expect([...bucket.objects.keys()]).toEqual([]);
	});

	test('the default keeps the extension-less key', async () => {
		const { app, bucket } = setup();
		const key = await upload(app);
		expect(bucket.puts).toContain(`items/avatar/${key}/256`);
		expect(bucket.puts.some((k) => k.endsWith('.webp'))).toBe(false);
	});

	test('mediaPlace adds the extension to a size only', () => {
		const place = mediaPlace('avatar', 'items', 'webp');
		expect(place(KEY)).toBe(`items/avatar/${KEY}`);
		expect(place(KEY, '256')).toBe(`items/avatar/${KEY}/256.webp`);
	});

	test("format: 'webp' through withImageRendition gives a .webp key", async () => {
		const { app, bucket } = setup(true);
		const key = await upload(app);
		expect([...bucket.objects.keys()].sort()).toEqual(
			[`items/avatar/${key}`, `items/avatar/${key}/256.webp`].sort(),
		);
	});

	test('keyExtension follows the format', async () => {
		const png = withImageRendition({ sizes: [64], keyExtension: true });
		expect(png.renditions.keyExtension).toBe('png');
		expect(withImageRendition({ sizes: [64] }).renditions.keyExtension).toBe(
			undefined,
		);
	});

	test('a bad keyExtension is a TypeError at declaration', () => {
		const renditions = {
			types: ['image/webp'],
			make: async () => [],
			keyExtension: '.webp',
		};
		expect(() =>
			defineMediaKind({
				name: 'avatar',
				accept: ['image/jpeg'],
				maxBytes: 10,
				public: true,
				authorizeWrite: () => true,
				sizes: ['256'],
				renditions,
			}),
		).toThrow(/keyExtension/);
	});

	test('keyExtension: WEBP and a non-string are rejected', () => {
		for (const keyExtension of ['WEBP', 'a.b', '', 5]) {
			expect(() =>
				defineMediaKind({
					name: 'avatar',
					accept: ['image/jpeg'],
					maxBytes: 10,
					public: true,
					authorizeWrite: () => true,
					sizes: ['256'],
					renditions: {
						types: ['image/webp'],
						make: async () => [],
						keyExtension: keyExtension as never,
					},
				}),
			).toThrow(/keyExtension/);
		}
	});

	test('a failure after the first rendition leaves the bucket empty', async () => {
		const memory = memoryBucket();
		const bucket = {
			...memory,
			put: (params: { key: string }, ...rest: unknown[]) => {
				if (params.key.endsWith('/64.webp')) throw new Error('disk full');
				return (memory.put as (...args: unknown[]) => Promise<unknown>)(
					params,
					...rest,
				);
			},
		} as typeof memory;
		const kind = defineMediaKind({
			name: 'avatar',
			accept: ['image/jpeg'],
			maxBytes: 1024 * 1024,
			authorizeWrite: () => true,
			authorizeRead: () => true,
			sizes: ['256', '64'],
			renditions: {
				types: ['image/webp'],
				keyExtension: 'webp',
				make: async () => [
					{ size: '256', contentType: 'image/webp', bytes: new Uint8Array(3) },
					{ size: '64', contentType: 'image/webp', bytes: new Uint8Array(3) },
				],
			},
		});
		const app = alxia().plugin(mediaRoutes([kind], { bucket }));
		const bytes = await picture(300, 300, 'jpeg');
		const res = await app.request('/media/avatar', {
			method: 'PUT',
			body: bytes,
			headers: {
				'content-type': 'image/jpeg',
				'content-length': String(bytes.length),
			},
		} as never);
		expect(res.status).toBe(500);
		expect(memory.puts.some((k) => k.endsWith('/256.webp'))).toBe(true);
		expect([...memory.objects.keys()]).toEqual([]);
	});

	test('a custom renditions with keyExtension works end to end', async () => {
		const bucket = memoryBucket();
		const kind = defineMediaKind({
			name: 'avatar',
			accept: ['image/jpeg'],
			maxBytes: 1024 * 1024,
			authorizeWrite: () => true,
			authorizeRead: () => true,
			authorizeDelete: () => true,
			sizes: ['256'],
			renditions: {
				types: ['image/webp'],
				keyExtension: 'webp',
				make: async () => [
					{ size: '256', contentType: 'image/webp', bytes: new Uint8Array(3) },
				],
			},
		});
		const app = alxia().plugin(mediaRoutes([kind], { bucket }));
		const bytes = await picture(300, 300, 'jpeg');
		const put = await app.request('/media/avatar', {
			method: 'PUT',
			body: bytes,
			headers: {
				'content-type': 'image/jpeg',
				'content-length': String(bytes.length),
			},
		} as never);
		const { key } = (await put.json()) as { key: string };
		expect(bucket.objects.has(`avatar/${key}/256.webp`)).toBe(true);
		expect((await app.request(`/media/avatar/${key}/256`)).status).toBe(200);
		await app.request(`/media/avatar/${key}`, { method: 'DELETE' });
		expect([...bucket.objects.keys()]).toEqual([]);
	});
});
