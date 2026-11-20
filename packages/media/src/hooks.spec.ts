import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { memoryBucket } from '../test/memory';
import { png } from '../test/s3';
import {
	defineMediaKind,
	MEDIA_REFUSAL_STATUS,
	MediaRefusal,
	type MediaRenditions,
	type MediaRoutesOptions,
	mediaPlace,
	mediaRoutes,
} from '.';

interface Target {
	request(path: string, init?: RequestInit): Response | Promise<Response>;
}

const KEY = /^[0-9a-f-]{36}$/;

const rendering = (seen: unknown[] = []): MediaRenditions => ({
	types: ['text/plain'],
	make: async (file) => {
		seen.push(file);
		return [
			{
				size: 'small',
				contentType: 'text/plain',
				bytes: new TextEncoder().encode('s'),
			},
		];
	},
});

interface Tenant {
	tenant: string | null;
}

function build(
	options: Partial<MediaRoutesOptions<Tenant>> = {},
	kind: Partial<Parameters<typeof defineMediaKind>[0]> = {},
	renditions = rendering(),
) {
	const bucket = memoryBucket();
	const files = defineMediaKind<Tenant>({
		name: 'files',
		accept: ['image/png'],
		maxBytes: 4096,
		authorizeWrite: () => true,
		authorizeRead: () => true,
		authorizeDelete: () => true,
		sizes: ['small'],
		renditions,
		...kind,
	} as never);
	const app = alxia()
		.derive(({ request }) => ({ tenant: request.headers.get('x-tenant') }))
		.plugin(mediaRoutes([files], { bucket, ...options }));
	return { app, bucket };
}

const put = (app: Target, tenant = 'a', bytes = png(300)) =>
	app.request('/media/files', {
		method: 'PUT',
		body: bytes,
		headers: {
			'content-type': 'image/png',
			'content-length': String(bytes.length),
			'x-tenant': tenant,
		},
	} as never);

describe('keepOriginal: false', () => {
	test('stores the renditions alone and hands make the uploaded bytes', async () => {
		const seen: { bytes: Uint8Array }[] = [];
		const { app, bucket } = build({}, { keepOriginal: false }, rendering(seen));
		const bytes = png(300);
		const res = await put(app, 'a', bytes);
		expect(res.status).toBe(200);
		const { key } = (await res.json()) as { key: string };
		expect(seen[0]?.bytes).toEqual(bytes);
		expect(bucket.puts).toEqual([`files/${key}/small`]);
		expect((await app.request(`/media/files/${key}`)).status).toBe(404);
		expect((await app.request(`/media/files/${key}/small`)).status).toBe(200);
	});

	test('a body over maxBytes or not its declared length stores nothing', async () => {
		const { app, bucket } = build({}, { keepOriginal: false });
		expect((await put(app, 'a', png(5000))).status).toBe(413);
		const short = await app.request('/media/files', {
			method: 'PUT',
			body: png(300),
			headers: { 'content-type': 'image/png', 'content-length': '299' },
		});
		expect(short.status).toBe(400);
		expect(bucket.puts).toEqual([]);
	});

	test('a failed rendition leaves nothing', async () => {
		const failing: MediaRenditions = {
			types: ['text/plain'],
			make: async () => {
				throw new MediaRefusal('unprocessable', { reason: 'decode' });
			},
		};
		const { app, bucket } = build({}, { keepOriginal: false }, failing);
		expect((await put(app)).status).toBe(422);
		expect(bucket.objects.size).toBe(0);
	});

	test('by default the original is stored too', async () => {
		const { app, bucket } = build();
		const { key } = (await (await put(app)).json()) as { key: string };
		expect(bucket.puts).toEqual([`files/${key}`, `files/${key}/small`]);
	});

	test('needs renditions', () => {
		expect(() =>
			defineMediaKind({
				name: 'x',
				accept: ['image/png'],
				maxBytes: 1,
				authorizeWrite: () => true,
				public: true,
				keepOriginal: false,
			}),
		).toThrow('keepOriginal: false needs renditions');
	});
});

describe('keyPrefix', () => {
	const options = {
		keyPrefix: (ctx: Tenant) =>
			ctx.tenant ? `tenants/${ctx.tenant}` : undefined,
	};

	test('writes, reads and deletes live under the request prefix', async () => {
		const { app, bucket } = build(options);
		const { key } = (await (await put(app, 'a')).json()) as { key: string };
		expect([...bucket.objects.keys()].sort()).toEqual([
			`tenants/a/files/${key}`,
			`tenants/a/files/${key}/small`,
		]);
		const get = (tenant: string, path = '') =>
			app.request(`/media/files/${key}${path}`, {
				headers: { 'x-tenant': tenant },
			});
		expect((await get('a')).status).toBe(200);
		expect((await get('a', '/small')).status).toBe(200);
		expect((await get('b')).status).toBe(404);
		expect((await get('b', '/small')).status).toBe(404);
		const del = (tenant: string) =>
			app.request(`/media/files/${key}`, {
				method: 'DELETE',
				headers: { 'x-tenant': tenant },
			});
		expect((await del('b')).status).toBe(204);
		expect(bucket.objects.size).toBe(2);
		expect((await del('a')).status).toBe(204);
		expect(bucket.objects.size).toBe(0);
	});

	test('Range and If-None-Match work under a prefix', async () => {
		const { app } = build(options);
		const bytes = png(300);
		const { key } = (await (await put(app, 'a', bytes)).json()) as {
			key: string;
		};
		const ranged = await app.request(`/media/files/${key}`, {
			headers: { 'x-tenant': 'a', range: 'bytes=0-9' },
		});
		expect(ranged.status).toBe(206);
		expect(ranged.headers.get('content-range')).toBe('bytes 0-9/300');
		expect(new Uint8Array(await ranged.arrayBuffer())).toEqual(
			bytes.slice(0, 10),
		);
		const first = await app.request(`/media/files/${key}`, {
			headers: { 'x-tenant': 'a' },
		});
		const etag = first.headers.get('etag') ?? '';
		await first.arrayBuffer();
		expect(etag).not.toBe('');
		const again = await app.request(`/media/files/${key}`, {
			headers: { 'x-tenant': 'a', 'if-none-match': etag },
		});
		expect(again.status).toBe(304);
		const other = await app.request(`/media/files/${key}`, {
			headers: { 'x-tenant': 'b', range: 'bytes=0-9' },
		});
		expect(other.status).toBe(404);
	});

	test('the hook may refuse the request', async () => {
		const { app, bucket } = build({
			keyPrefix: (ctx) => {
				if (ctx.tenant === null) throw new MediaRefusal('forbidden');
				return `t/${ctx.tenant}`;
			},
		});
		const res = await app.request('/media/files', {
			method: 'PUT',
			body: png(300),
			headers: { 'content-type': 'image/png' },
		});
		expect(res.status).toBe(403);
		expect(bucket.puts).toEqual([]);
	});

	test.each(['../x', 'a//b', '/a', 'a/', 'a b', '.'])(
		"a prefix that is not plain folders (%p) is the app's bug, a 500",
		async (bad) => {
			const { app, bucket } = build({ keyPrefix: () => bad });
			const res = await put(app);
			expect(res.status).toBe(500);
			expect(bucket.puts).toEqual([]);
		},
	);

	test('no prefix keeps the default keys', async () => {
		const { app, bucket } = build({ keyPrefix: () => undefined });
		const { key } = (await (await put(app)).json()) as { key: string };
		expect(bucket.puts[0]).toBe(`files/${key}`);
	});
});

describe('authorize callbacks answering a refusal', () => {
	test('authorizeDelete: 409 in_use with params, and the file stays', async () => {
		const { app, bucket } = build(
			{},
			{
				authorizeDelete: () => ({
					code: 'in_use',
					status: 409,
					params: { count: 3 },
				}),
			},
		);
		const { key } = (await (await put(app)).json()) as { key: string };
		const res = await app.request(`/media/files/${key}`, { method: 'DELETE' });
		expect(res.status).toBe(409);
		expect(await res.json()).toEqual({ error: 'in_use', count: 3 });
		expect(res.headers.get('cache-control')).toBe('no-store');
		expect(bucket.objects.size).toBe(2);
	});

	test('false is still a 403', async () => {
		const { app } = build({}, { authorizeDelete: () => false });
		const { key } = (await (await put(app)).json()) as { key: string };
		expect(
			(await app.request(`/media/files/${key}`, { method: 'DELETE' })).status,
		).toBe(403);
	});

	test('params cannot rename the error or the status', async () => {
		const { app } = build(
			{},
			{
				authorizeDelete: () => ({
					code: 'in_use',
					status: 409,
					params: { error: 'x', status: 200, count: 1 },
				}),
			},
		);
		const { key } = (await (await put(app)).json()) as { key: string };
		const res = await app.request(`/media/files/${key}`, { method: 'DELETE' });
		expect(res.status).toBe(409);
		expect(await res.json()).toEqual({ error: 'in_use', count: 1 });
	});

	test('authorizeWrite and authorizeRead may answer one too', async () => {
		const { app } = build(
			{},
			{
				authorizeWrite: () => ({ code: 'quota', status: 402 }),
				authorizeRead: () => ({ code: 'archived', status: 410 }),
			},
		);
		const res = await put(app);
		expect(res.status).toBe(402);
		expect(await res.json()).toEqual({ error: 'quota' });
		const read = await app.request(`/media/files/${crypto.randomUUID()}`);
		expect(read.status).toBe(410);
	});

	test('`unauthenticated` is a code of the package: a 401 with no status given', async () => {
		const { app } = build(
			{},
			{
				authorizeWrite: () => ({ code: 'unauthenticated' }),
				authorizeRead: () => ({ code: 'unauthenticated' }),
				authorizeDelete: () => ({ code: 'unauthenticated' }),
			},
		);
		const written = await put(app);
		expect(written.status).toBe(401);
		expect(await written.json()).toEqual({ error: 'unauthenticated' });
		expect(written.headers.get('cache-control')).toBe('no-store');
		const read = await app.request(`/media/files/${crypto.randomUUID()}`);
		expect(read.status).toBe(401);
		const deleted = await app.request(`/media/files/${crypto.randomUUID()}`, {
			method: 'DELETE',
		});
		expect(deleted.status).toBe(401);
		expect(MEDIA_REFUSAL_STATUS.unauthenticated).toBe(401);
	});

	test('`false` still answers 403 (write, delete) and 404 (read)', async () => {
		const { app } = build(
			{},
			{ authorizeWrite: () => false, authorizeRead: () => false },
		);
		expect((await put(app)).status).toBe(403);
		const read = await app.request(`/media/files/${crypto.randomUUID()}`);
		expect(read.status).toBe(404);
	});

	test('a code of your own with no status is a 500', async () => {
		const { app } = build({}, { authorizeWrite: () => ({ code: 'quota' }) });
		expect((await put(app)).status).toBe(500);
	});

	test('an inherited property name is not a code of the package: a 500', async () => {
		const { app } = build(
			{},
			{ authorizeWrite: () => ({ code: 'constructor' }) },
		);
		expect((await put(app)).status).toBe(500);
	});

	test('a denial with a bad status or code is a 500', async () => {
		for (const bad of [
			{ code: 'in_use', status: 200 },
			{ code: 'In Use', status: 409 },
			{ code: 'in_use', status: 'x' },
		]) {
			const { app } = build({}, { authorizeDelete: () => bad as never });
			const { key } = (await (await put(app)).json()) as { key: string };
			expect(
				(await app.request(`/media/files/${key}`, { method: 'DELETE' })).status,
			).toBe(500);
		}
	});

	test('the `refusal` option sees the custom refusal', async () => {
		const { app } = build(
			{
				refusal: (refusal, ctx) =>
					ctx.reply(refusal.status as never, { why: refusal.code }),
			},
			{ authorizeDelete: () => ({ code: 'in_use', status: 409 }) },
		);
		const { key } = (await (await put(app)).json()) as { key: string };
		const res = await app.request(`/media/files/${key}`, { method: 'DELETE' });
		expect(res.status).toBe(409);
		expect(await res.json()).toEqual({ why: 'in_use' });
	});
});

describe('MediaRefusal status', () => {
	test('a status outside 400 to 599 is ignored', () => {
		expect(new MediaRefusal('x_y', { status: 200 }).status).toBe(500);
		expect(new MediaRefusal('x_y', { status: 99999 }).status).toBe(500);
		expect(new MediaRefusal('x_y', { status: 409.5 }).status).toBe(500);
		expect(new MediaRefusal('forbidden', { status: 200 }).status).toBe(403);
		expect(new MediaRefusal('x_y', { status: 409 }).status).toBe(409);
	});
});

describe('refusal params', () => {
	test('min and params are answered beside the code', async () => {
		const { app } = build(
			{},
			{},
			{
				types: ['text/plain'],
				make: async () => {
					throw new MediaRefusal('unprocessable', {
						reason: 'dimensions',
						min: 256,
						params: { found: 100 },
					});
				},
			},
		);
		const res = await put(app);
		expect(res.status).toBe(422);
		expect(await res.json()).toEqual({
			error: 'unprocessable',
			found: 100,
			reason: 'dimensions',
			min: 256,
		});
	});

	test('as an RFC 9457 problem too', async () => {
		const bucket = memoryBucket();
		const files = defineMediaKind({
			name: 'files',
			accept: ['image/png'],
			maxBytes: 4096,
			authorizeWrite: () => true,
			public: true,
			authorizeDelete: () => ({
				code: 'in_use',
				status: 409,
				params: { count: 2 },
			}),
		});
		const app = alxia({ errors: 'problem' }).plugin(
			mediaRoutes([files], { bucket }),
		);
		const { key } = (await (await put(app as never)).json()) as { key: string };
		const res = await app.request(`/media/files/${key}`, { method: 'DELETE' });
		expect(res.status).toBe(409);
		const body = (await res.json()) as Record<string, unknown>;
		expect(body).toMatchObject({
			type: 'urn:alxia:media:in-use',
			status: 409,
			count: 2,
		});
	});
});

describe('uploaded (the response hook)', () => {
	test('shapes the body of a successful upload', async () => {
		const { app } = build({
			uploaded: (up, ctx) => ({
				key: up.key,
				version: 1,
				sizes: up.sizes,
				kind: up.kind,
				tenant: ctx.tenant,
			}),
		});
		const res = await put(app, 'a');
		expect(res.status).toBe(200);
		const body = (await res.json()) as Record<string, unknown>;
		expect(body).toEqual({
			key: expect.stringMatching(KEY),
			version: 1,
			sizes: ['small'],
			kind: 'files',
			tenant: 'a',
		});
	});

	test('gives each stored rendition with its type and dimensions', async () => {
		const seen: unknown[] = [];
		const { app } = build(
			{ uploaded: (up) => (seen.push(up.renditions), { key: up.key }) },
			{},
			{
				types: ['image/png'],
				make: async () => [
					{
						size: 'small',
						contentType: 'image/png',
						bytes: new Uint8Array([1]),
						width: 32,
						height: 24,
					},
				],
			},
		);
		expect((await put(app)).status).toBe(200);
		expect(seen).toEqual([
			[{ size: 'small', contentType: 'image/png', width: 32, height: 24 }],
		]);
	});

	test('a rendition without dimensions has none in the hook', async () => {
		const seen: unknown[] = [];
		const { app } = build({
			uploaded: (up) => (seen.push(up.renditions), { key: up.key }),
		});
		expect((await put(app)).status).toBe(200);
		expect(seen).toEqual([[{ size: 'small', contentType: 'text/plain' }]]);
	});

	test('a hook that throws on a keepOriginal: false kind removes the renditions', async () => {
		const { app, bucket } = build(
			{
				uploaded: () => {
					throw new MediaRefusal('forbidden');
				},
			},
			{ keepOriginal: false },
		);
		expect((await put(app)).status).toBe(403);
		expect(bucket.puts.length).toBe(1);
		expect(bucket.objects.size).toBe(0);
	});

	test('by default the body is { key, contentType, size }', async () => {
		const { app } = build();
		expect(await (await put(app)).json()).toEqual({
			key: expect.stringMatching(KEY),
			contentType: 'image/png',
			size: 300,
		});
	});

	test('a hook that throws removes what was stored', async () => {
		const { app, bucket } = build({
			uploaded: () => {
				throw new MediaRefusal('forbidden');
			},
		});
		expect((await put(app)).status).toBe(403);
		expect(bucket.puts.length).toBe(2);
		expect(bucket.objects.size).toBe(0);
	});
});

describe('mediaPlace', () => {
	const key = '0b1c2d3e-0000-4000-8000-000000000000';

	test('places a key under a checked prefix', () => {
		expect(mediaPlace('files', 'tenants/a')(key, 'small')).toBe(
			`tenants/a/files/${key}/small`,
		);
		expect(mediaPlace('files')(key)).toBe(`files/${key}`);
		expect(mediaPlace('files', '')(key)).toBe(`files/${key}`);
	});

	test.each(['../x', 'a//b', '/a', 'a%2Fb', 'a b'])(
		'refuses the prefix %p',
		(bad) => {
			expect(() => mediaPlace('files', bad)).toThrow(TypeError);
		},
	);
});
