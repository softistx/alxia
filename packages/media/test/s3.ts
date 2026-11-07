/** A real S3 API for the specs: SeaweedFS, started by `@softistx/s3/testing`. */
import { bindBucket, defineBucket } from '@softistx/s3';
import { startTestS3, type TestS3 } from '@softistx/s3/testing';
import type { MediaBucket } from '../src';

export interface TestMedia {
	readonly s3: TestS3;
	readonly bucket: MediaBucket;
	readonly reset: () => Promise<void>;
}

export async function startMedia(name: string): Promise<TestMedia> {
	const s3 = await startTestS3();
	await s3.createBucket(name);
	const bucket = bindBucket(
		defineBucket({ bucket: name, key: (p: { key: string }) => p.key }),
		s3.options,
	);
	return { s3, bucket, reset: () => s3.reset(name) };
}

/** Bytes that start like a PNG, `length` long. */
export function png(length = 64): Uint8Array<ArrayBuffer> {
	const bytes = new Uint8Array(length);
	bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
	for (let i = 8; i < length; i++) bytes[i] = i % 251;
	return bytes;
}

export function pdf(text = 'hello'): Uint8Array<ArrayBuffer> {
	return new TextEncoder().encode(`%PDF-1.7\n${text}`);
}
