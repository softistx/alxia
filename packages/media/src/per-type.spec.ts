import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { memoryBucket } from '../test/memory';
import { png } from '../test/s3';
import { defineMediaKind, type MediaRenditions, mediaRoutes } from '.';

const PDF = new TextEncoder().encode(
	'%PDF-1.7\n%test\n1 0 obj\n<<>>\nendobj\n',
);

const rendering = (seen: string[] = []): MediaRenditions => ({
	types: ['text/plain'],
	make: async (file) => {
		seen.push(file.contentType);
		return [
			{
				size: 'small',
				contentType: 'text/plain',
				bytes: new TextEncoder().encode('s'),
			},
		];
	},
});

function build(
	kind: Partial<Parameters<typeof defineMediaKind>[0]> = {},
	renditions = rendering(),
) {
	const bucket = memoryBucket();
	const files = defineMediaKind({
		name: 'files',
		accept: ['image/png', 'application/pdf'],
		maxBytes: 4096,
		authorizeWrite: () => true,
		authorizeRead: () => true,
		sizes: ['small'],
		renditions,
		...kind,
	} as never);
	const app = alxia().plugin(mediaRoutes([files], { bucket }));
	const put = async (bytes: Uint8Array, type: string) => {
		const res = await app.request('/media/files', {
			method: 'PUT',
			body: bytes as never,
			headers: { 'content-type': type, 'content-length': String(bytes.length) },
		});
		return (await res.json()) as { key: string };
	};
	return { app, bucket, put };
}

describe('keepOriginal as a list of types', () => {
	test('a listed type keeps its bytes, the others store only their renditions', async () => {
		const seen: string[] = [];
		const { app, bucket, put } = build(
			{ keepOriginal: ['application/pdf'] },
			rendering(seen),
		);
		const image = await put(png(300), 'image/png');
		const doc = await put(PDF, 'application/pdf');
		expect(bucket.puts).toEqual([
			`files/${image.key}/small`,
			`files/${doc.key}`,
		]);
		expect(seen).toEqual(['image/png']);
		expect((await app.request(`/media/files/${image.key}`)).status).toBe(404);
		const pdf = await app.request(`/media/files/${doc.key}`);
		expect(pdf.status).toBe(200);
		expect(new Uint8Array(await pdf.arrayBuffer())).toEqual(PDF);
		expect((await app.request(`/media/files/${doc.key}/small`)).status).toBe(
			404,
		);
	});

	test('renditionTypes also renders a kept type', async () => {
		const seen: string[] = [];
		const { bucket, put } = build(
			{
				keepOriginal: ['image/png', 'application/pdf'],
				renditionTypes: ['image/png'],
			},
			rendering(seen),
		);
		const image = await put(png(300), 'image/png');
		expect(bucket.puts).toEqual([
			`files/${image.key}`,
			`files/${image.key}/small`,
		]);
	});

	test('refuses a list that names a type the kind does not accept, or leaves one unstored', () => {
		expect(() => build({ keepOriginal: ['text/plain'] })).toThrow(
			'keepOriginal lists text/plain',
		);
		expect(() =>
			build({ keepOriginal: ['application/pdf'], renditionTypes: [] }),
		).toThrow('image/png');
		expect(() => build({ keepOriginal: [] })).toThrow('keepOriginal');
	});
});

describe('attachment', () => {
	test('true forces a download of every file, and of its sizes', async () => {
		const { app, put } = build({ attachment: true });
		const doc = await put(PDF, 'application/pdf');
		const res = await app.request(`/media/files/${doc.key}`);
		expect(res.headers.get('content-disposition')).toBe('attachment');
		expect(res.headers.get('content-type')).toBe('application/pdf');
	});

	test('a list forces it for those types only', async () => {
		const { app, put } = build({ attachment: ['application/pdf'] });
		const doc = await put(PDF, 'application/pdf');
		const image = await put(png(300), 'image/png');
		expect(
			(await app.request(`/media/files/${doc.key}`)).headers.get(
				'content-disposition',
			),
		).toBe('attachment');
		expect(
			(await app.request(`/media/files/${image.key}`)).headers.get(
				'content-disposition',
			),
		).toBeNull();
	});

	test('by default a PDF is inline, as before', async () => {
		const { app, put } = build();
		const doc = await put(PDF, 'application/pdf');
		expect(
			(await app.request(`/media/files/${doc.key}`)).headers.get(
				'content-disposition',
			),
		).toBe('inline');
	});

	test('refuses a bad value', () => {
		expect(() => build({ attachment: ['text/plain'] })).toThrow('attachment');
		expect(() => build({ attachment: 'yes' as never })).toThrow('attachment');
	});
});
