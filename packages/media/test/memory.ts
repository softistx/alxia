/** A bucket held in a Map, for the specs that need no S3 server. */
import type { OpenedObject } from '@softistx/s3';
import type { MediaBucket } from '../src';

export interface MemoryBucket extends MediaBucket {
	/** The objects, by bucket key. */
	readonly objects: Map<string, { bytes: Uint8Array; type: string }>;
	/** Every key put, in order, even if removed since. */
	readonly puts: string[];
}

export function memoryBucket(): MemoryBucket {
	const objects = new Map<string, { bytes: Uint8Array; type: string }>();
	const puts: string[] = [];
	return {
		objects,
		puts,
		open: async ({ key }) => {
			const found = objects.get(key);
			if (found === undefined) return undefined;
			const copy = found.bytes.slice();
			return {
				stream: new Response(copy).body,
				size: copy.length,
				contentLength: copy.length,
				contentType: found.type,
				eTag: `"${key}"`,
			} as unknown as OpenedObject;
		},
		put: async ({ key }, body, options) => {
			puts.push(key);
			const bytes = new Uint8Array(
				await new Response(body as never).arrayBuffer(),
			);
			objects.set(key, { bytes, type: options?.type ?? '' });
			return undefined as never;
		},
		delete: async ({ key }) => {
			objects.delete(key);
			return undefined as never;
		},
	};
}
