import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { memoryBucket } from '../test/memory';
import { png } from '../test/s3';
import { defineMediaKind, mediaRoutes } from '.';

const DEFAULT = 'private, max-age=31536000, immutable';

async function setup(cacheControl?: string, allowed = { value: true }) {
	const bucket = memoryBucket();
	const calls: string[] = [];
	const kind = defineMediaKind({
		name: 'files',
		accept: ['image/png'],
		maxBytes: 4096,
		authorizeWrite: () => true,
		authorizeRead: (_ctx, key) => {
			calls.push(key);
			return allowed.value;
		},
		...(cacheControl !== undefined && { cacheControl }),
	});
	const app = alxia().plugin(mediaRoutes([kind], { bucket }));
	const bytes = png(300);
	const put = await app.request('/media/files', {
		method: 'PUT',
		body: bytes,
		headers: {
			'content-type': 'image/png',
			'content-length': String(bytes.length),
		},
	} as never);
	const { key } = (await put.json()) as { key: string };
	calls.length = 0;
	return { app, key, calls };
}

describe('cacheControl', () => {
	test('the default is unchanged', async () => {
		const { app, key } = await setup();
		const res = await app.request(`/media/files/${key}`);
		expect(res.headers.get('cache-control')).toBe(DEFAULT);
	});

	test('a custom value is on 200, 206 and 304', async () => {
		const { app, key } = await setup('private, no-cache');
		const ok = await app.request(`/media/files/${key}`);
		expect(ok.status).toBe(200);
		expect(ok.headers.get('cache-control')).toBe('private, no-cache');
		const etag = ok.headers.get('etag') as string;
		await ok.arrayBuffer();

		const part = await app.request(`/media/files/${key}`, {
			headers: { range: 'bytes=0-9' },
		});
		expect(part.status).toBe(206);
		expect(part.headers.get('cache-control')).toBe('private, no-cache');
		await part.arrayBuffer();

		const same = await app.request(`/media/files/${key}`, {
			headers: { 'if-none-match': etag },
		});
		expect(same.status).toBe(304);
		expect(same.headers.get('cache-control')).toBe('private, no-cache');
	});

	test('authorizeRead runs before the 304, and a lost permission is a 404', async () => {
		const allowed = { value: true };
		const { app, key, calls } = await setup('private, no-cache', allowed);
		const first = await app.request(`/media/files/${key}`);
		const etag = first.headers.get('etag') as string;
		await first.arrayBuffer();
		const conditional = { headers: { 'if-none-match': etag } };
		expect((await app.request(`/media/files/${key}`, conditional)).status).toBe(
			304,
		);
		expect(calls).toEqual([key, key]);
		allowed.value = false;
		const lost = await app.request(`/media/files/${key}`, conditional);
		expect(lost.status).toBe(404);
		expect(lost.headers.get('cache-control')).toBe('no-store');
	});

	test('a value that is empty or on several lines is refused at declaration', () => {
		for (const bad of ['', '  ', 'no-cache\r\nx: y']) {
			expect(() =>
				defineMediaKind({
					name: 'files',
					accept: ['image/png'],
					maxBytes: 1,
					authorizeWrite: () => true,
					authorizeRead: () => true,
					cacheControl: bad,
				}),
			).toThrow(/cacheControl/);
		}
	});
});
