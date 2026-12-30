/** An app with one scanned kind, on each of the three paths an upload is written by. */
import { alxia } from '@softistx/alxia';
import {
	defineMediaKind,
	type MediaBucket,
	type MediaRoutesOptions,
	type MediaScan,
	type MediaScanOutcome,
	mediaRoutes,
} from '../src';
import { png } from './s3';

/** How a body reaches the bucket: see `storeBody`. */
export const PATHS = ['streamed', 'held', 'renditions only'] as const;
export type Path = (typeof PATHS)[number];

export interface Spies {
	/** `verdict` and `make`, in the order they happened. */
	readonly events: string[];
	/** Every bucket key written, removed since or not. */
	readonly puts: string[];
	readonly outcomes: MediaScanOutcome[];
}

export const spies = (): Spies => ({ events: [], puts: [], outcomes: [] });

/** `bucket`, remembering what is written to it. */
export function watched(bucket: MediaBucket, puts: string[]): MediaBucket {
	const put = (...args: Parameters<MediaBucket['put']>) => {
		puts.push(args[0].key);
		return Reflect.apply(bucket.put, bucket, args) as Promise<unknown>;
	};
	return {
		open: (params, options) => bucket.open(params, options),
		delete: (params, options) => bucket.delete(params, options),
		put: put as MediaBucket['put'],
	};
}

export function scanApp(
	path: Path,
	bucket: MediaBucket,
	scan: MediaScan<object> | undefined,
	seen: Spies,
	options: Partial<MediaRoutesOptions> = {},
) {
	const files = defineMediaKind({
		name: 'files',
		accept: ['image/png'],
		maxBytes: 64 * 1024,
		authorizeWrite: () => true,
		authorizeRead: () => true,
		sizes: ['thumb'],
		keepOriginal: path !== 'renditions only',
		renditions: {
			types: ['text/plain'],
			make: async () => {
				seen.events.push('make');
				return [
					{
						size: 'thumb',
						contentType: 'text/plain',
						bytes: new TextEncoder().encode('small'),
					},
				];
			},
		},
		...(scan && {
			scan: {
				scanned: (_, outcome) => {
					seen.outcomes.push(outcome);
				},
				...scan,
			},
		}),
	});
	return alxia().plugin(
		mediaRoutes([files], {
			bucket: watched(bucket, seen.puts),
			...options,
		}),
	);
}

/** `bytes` as a stream of small chunks. */
export const stream = (bytes: Uint8Array, size = 100) =>
	new ReadableStream<Uint8Array>({
		start(controller) {
			for (let i = 0; i < bytes.length; i += size) {
				controller.enqueue(bytes.slice(i, i + size));
			}
			controller.close();
		},
	});

/** The `PUT` of a PNG: with its length declared, except on the `held` path. */
export function upload(
	path: Path,
	bytes = png(300),
	init: { body?: ReadableStream<Uint8Array>; signal?: AbortSignal } = {},
) {
	return new Request('http://localhost/media/files', {
		method: 'PUT',
		body: init.body ?? stream(bytes),
		...(init.signal && { signal: init.signal }),
		headers: {
			'content-type': 'image/png',
			...(path !== 'held' && { 'content-length': String(bytes.length) }),
		},
	});
}
