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
		open: async ({ key }, options) => {
			const found = objects.get(key);
			if (found === undefined) return undefined;
			const total = found.bytes.length;
			const range = options?.range as
				| { start?: number; end?: number; suffix?: number }
				| undefined;
			let [from, to] = [0, total];
			if (range?.suffix !== undefined) from = Math.max(0, total - range.suffix);
			else if (range !== undefined)
				[from, to] = [range.start ?? 0, range.end ?? total];
			const copy = found.bytes.slice(from, to);
			return {
				stream: new Response(copy).body,
				size: total,
				contentLength: copy.length,
				contentType: found.type,
				eTag: `"${key}"`,
				...(range !== undefined && {
					contentRange: `bytes ${from}-${to - 1}/${total}`,
				}),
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
