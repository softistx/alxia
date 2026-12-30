/** A kind with `scan`: what each verdict and each failure comes to, on each write path. */
import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
} from 'bun:test';
import { png, startMedia, type TestMedia } from '../test/s3';
import {
	PATHS,
	type Path,
	type Spies,
	scanApp,
	spies,
	upload,
} from '../test/scan-app';
import { type FakeScript, fakeScanner } from '../test/scanner';
import type { MediaScan } from './scan-types';

let media: TestMedia;
let seen: Spies;

beforeAll(async () => {
	media = await startMedia('media-scan');
}, 180_000);
afterAll(() => media.s3.stop());
beforeEach(async () => {
	seen = spies();
	await media.reset();
});

/** One upload through a kind whose scanner follows `script`. */
async function send(
	path: Path,
	script: FakeScript,
	scan: Partial<MediaScan<object>> = {},
) {
	const scanner = fakeScanner(script, seen.events);
	const app = scanApp(path, media.bucket, { scanner, ...scan }, seen);
	const bytes = png(300);
	const response = await app.fetch(upload(path, bytes));
	const body = (await response.json()) as Record<string, unknown>;
	return { response, body, scanner, bytes };
}

/** The keys written that are still there. */
async function left() {
	const found: string[] = [];
	for (const key of seen.puts) {
		const object = await media.bucket.open({ key });
		if (object !== undefined) {
			found.push(key);
			await object.stream?.cancel();
		}
	}
	return found;
}

const STORED = { streamed: 2, held: 2, 'renditions only': 1 } as const;

describe.each(PATHS)('scan, %s', (path) => {
	test('clean: the whole body is scanned, and the verdict comes before any rendition', async () => {
		const { response, body, scanner, bytes } = await send(path, {});
		expect(response.status).toBe(200);
		expect(body).toMatchObject({ size: 300, scan: 'clean' });
		expect(scanner.sessions).toHaveLength(1);
		expect(scanner.sessions[0]?.bytes).toEqual([...bytes]);
		expect(scanner.sessions[0]?.aborted).toBe(false);
		expect(seen.events).toEqual(['verdict', 'make']);
		expect(await left()).toHaveLength(STORED[path]);
		expect(seen.outcomes).toEqual([
			{
				key: body['key'] as string,
				contentType: 'image/png',
				size: 300,
				status: 'clean',
			},
		]);
	});

	test('infected: refused 422 with nothing left, and the signature kept from the caller', async () => {
		const { response, body, scanner } = await send(path, {
			verdict: { status: 'infected', signature: 'Test.Signature' },
		});
		expect(response.status).toBe(422);
		expect(body).toEqual({ error: 'infected' });
		expect(await left()).toEqual([]);
		expect(seen.events).toEqual(['verdict']);
		expect(scanner.sessions).toHaveLength(1);
		expect(seen.outcomes).toMatchObject([
			{ status: 'infected', signature: 'Test.Signature', size: 300 },
		]);
	});

	test('unscannable: accepted and reported by default', async () => {
		const { response, body } = await send(path, {
			verdict: { status: 'unscannable', reason: 'encrypted' },
		});
		expect(response.status).toBe(200);
		expect(body['scan']).toBe('unscannable');
		expect(await left()).toHaveLength(STORED[path]);
		expect(seen.outcomes).toMatchObject([
			{ status: 'unscannable', reason: 'encrypted' },
		]);
	});

	test('unscannable: refused when the kind says so', async () => {
		const { response, body } = await send(
			path,
			{ verdict: { status: 'unscannable', reason: 'limits' } },
			{ onUnscannable: 'refuse' },
		);
		expect(response.status).toBe(422);
		expect(body).toEqual({ error: 'unscannable', reason: 'limits' });
		expect(await left()).toEqual([]);
		expect(seen.events).toEqual(['verdict']);
		expect(seen.outcomes).toEqual([]);
	});

	describe.each(['open', 'write', 'end'] as const)('down at %s', (fail) => {
		test('refused 503 by default, with nothing left', async () => {
			const { response, body, scanner } = await send(path, { fail });
			expect(response.status).toBe(503);
			expect(response.headers.get('retry-after')).toBe('30');
			expect(body).toEqual({ error: 'unavailable', retryAfter: 30 });
			expect(await left()).toEqual([]);
			expect(seen.events).toEqual([]);
			expect(seen.outcomes).toEqual([]);
			expect(scanner.sessions.every((s) => s.aborted)).toBe(true);
		});

		test('stored and reported pending under accept', async () => {
			const { response, body, scanner } = await send(
				path,
				{ fail },
				{ onUnavailable: 'accept' },
			);
			expect(response.status).toBe(200);
			expect(body).toMatchObject({ size: 300, scan: 'pending' });
			expect(await left()).toHaveLength(STORED[path]);
			expect(seen.outcomes).toMatchObject([
				{ status: 'pending', key: body['key'] },
			]);
			expect(scanner.sessions.every((s) => s.aborted)).toBe(true);
		});
	});
});
