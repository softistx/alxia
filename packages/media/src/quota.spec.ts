import { describe, expect, spyOn, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { memoryBucket } from '../test/memory';
import { png } from '../test/s3';
import { defineMediaKind, type MediaKindInput, mediaRoutes } from '.';

interface Seen {
	declared: number | undefined;
	type: string;
	tenant: string | null;
}

function build(
	quota: NonNullable<MediaKindInput<{ tenant: string | null }>['quota']>,
	throttle?: () => boolean,
) {
	const bucket = memoryBucket();
	const files = defineMediaKind<{ tenant: string | null }>({
		name: 'files',
		accept: ['image/png'],
		maxBytes: 4096,
		authorizeWrite: () => true,
		authorizeRead: () => true,
		quota,
		...(throttle !== undefined && { throttle }),
	});
	const app = alxia()
		.derive(({ request }) => ({ tenant: request.headers.get('x-tenant') }))
		.plugin(mediaRoutes([files], { bucket }));
	return { app, bucket };
}

const put = (
	app: ReturnType<typeof build>['app'],
	bytes: Uint8Array,
	headers: Record<string, string> = {},
) => {
	return {
		res: app.request('/media/files', {
			method: 'PUT',
			body: bytes,
			headers: {
				'content-type': 'image/png',
				'content-length': String(bytes.length),
				'x-tenant': 'acme',
				...headers,
			},
		} as never),
	};
};

describe('quota', () => {
	test('is given the declared length, the type and the context, before the body is read', async () => {
		const seen: Seen[] = [];
		const used: boolean[] = [];
		const { app } = build((ctx, upload) => {
			seen.push({ ...upload, tenant: ctx.tenant });
			used.push(ctx.request.bodyUsed);
			return true;
		});
		const { res } = put(app, png(300));
		expect((await res).status).toBe(200);
		expect(seen).toEqual([
			{ declared: 300, type: 'image/png', tenant: 'acme' },
		]);
		expect(used).toEqual([false]);
	});

	test('a refusal stores nothing and the body is never read', async () => {
		const used: boolean[] = [];
		const { app, bucket } = build((ctx, { declared }) => {
			used.push(ctx.request.bodyUsed);
			return declared !== undefined && declared > 200
				? { code: 'quota_exceeded', status: 402, params: { needed: declared } }
				: true;
		});
		const answered = await put(app, png(300)).res;
		expect(answered.status).toBe(402);
		expect(await answered.json()).toMatchObject({ error: 'quota_exceeded' });
		expect(used).toEqual([false]);
		expect(bucket.puts).toEqual([]);
	});

	test('false is a 403', async () => {
		const { app } = build(() => false);
		expect((await put(app, png(300)).res).status).toBe(403);
	});

	test('a body that does not declare its length gets declared undefined', async () => {
		const seen: (number | undefined)[] = [];
		const { app } = build((_ctx, { declared }) => {
			seen.push(declared);
			return true;
		});
		await app.request('/media/files', {
			method: 'PUT',
			body: png(300),
			headers: { 'content-type': 'image/png', 'x-tenant': 'acme' },
		} as never);
		expect(seen).toEqual([undefined]);
	});

	test('runs after the limit and the type checks, and after the throttle', async () => {
		const calls: number[] = [];
		const { app } = build(() => {
			calls.push(1);
			return true;
		});
		expect((await put(app, png(5000)).res).status).toBe(413);
		expect(
			(await put(app, png(300), { 'content-type': 'text/plain' }).res).status,
		).toBe(415);
		expect(calls).toEqual([]);
	});

	test('a throttled upload is a 429 and quota is never called', async () => {
		const calls: number[] = [];
		const { app } = build(
			() => {
				calls.push(1);
				return true;
			},
			() => false,
		);
		expect((await put(app, png(300)).res).status).toBe(429);
		expect(calls).toEqual([]);
	});

	test('a quota that throws is a 500 and stores nothing', async () => {
		const log = spyOn(console, 'error').mockImplementation(() => undefined);
		const { app, bucket } = build(() => {
			throw new Error('db down');
		});
		const status = (await put(app, png(300)).res).status;
		log.mockRestore();
		expect(status).toBe(500);
		expect(bucket.puts).toEqual([]);
	});

	test('content-length 0 is refused before quota runs', async () => {
		const calls: number[] = [];
		const { app } = build(() => {
			calls.push(1);
			return true;
		});
		const res = await put(app, new Uint8Array(0)).res;
		expect(res.status).toBe(400);
		expect(calls).toEqual([]);
	});
});
