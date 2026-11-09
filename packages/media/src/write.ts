/** `PUT` and `DELETE`: a body streamed into the bucket under a fresh key. */

import type { AnyReply } from '@alxia/core';
import { S3Error } from '@softistx/s3';
import { collected, joined, readHead, resumed } from './body';
import type { MediaBucket } from './bucket';
import { isMediaKey, mediaObjectKey, newMediaKey } from './key';
import { essenceOf, type MediaContext, type MediaKind } from './kind';
import { MediaRefusal } from './refusal';
import { storeRenditions } from './rendition';
import { canSniff, SNIFF_BYTES, sniffs } from './sniff';

/** What a successful upload answers: the key to keep, never a URL. */
export interface MediaUpload {
	readonly key: string;
	readonly contentType: string;
	readonly size: number;
}

/**
 * Streams a body into the bucket. The bucket's idle deadline covers the
 * client too, since it waits on the body: a `TIMEOUT` that fell while the
 * body waited on the client is the client's stall, refused `stalled`.
 */
async function store(
	bucket: MediaBucket,
	params: { readonly key: string },
	source: ReturnType<typeof resumed>,
	options: { type: string; size: number; timeoutMs: number },
): Promise<void> {
	try {
		await bucket.put(params, source.body, options);
	} catch (error) {
		if (
			source.stalled() &&
			error instanceof S3Error &&
			error.code === 'TIMEOUT'
		) {
			throw new MediaRefusal('stalled', {}, { cause: error });
		}
		throw error;
	}
}

/**
 * Stores the request's body as a new file of `kind`, then, for a kind with
 * `renditions`, what it makes of it (see `storeRenditions`).
 */
export async function upload(
	ctx: MediaContext<object>,
	kind: MediaKind<object>,
	bucket: MediaBucket,
	timeoutMs: number,
): Promise<MediaUpload> {
	const stored = await storeBody(ctx, kind, bucket, timeoutMs);
	const { renditions } = kind;
	if (renditions !== undefined) {
		await storeRenditions(bucket, { ...kind, renditions }, stored, timeoutMs);
	}
	return stored;
}

/**
 * Stores the request's body as a new file of `kind`. In order: the caller
 * may write, the kind's throttle lets it through (before a byte is read),
 * the type is one the kind accepts, the declared length is within the
 * limit, the first bytes are the type's. A body that declares its length
 * streams straight into the bucket; one that does not is held in memory up
 * to the kind's `maxBytes` (and refused past it), because the bucket needs
 * the length before the first byte. Reading the body has an idle deadline,
 * `timeoutMs`, restarted at each chunk: a client that stalls is refused
 * `stalled` (408), and nothing is stored.
 */
async function storeBody(
	ctx: MediaContext<object>,
	kind: MediaKind<object>,
	bucket: MediaBucket,
	timeoutMs: number,
): Promise<MediaUpload> {
	if (!(await kind.authorizeWrite(ctx))) throw new MediaRefusal('forbidden');
	if (kind.throttle !== undefined) {
		const decision = await kind.throttle(ctx);
		if (decision === false) throw new MediaRefusal('throttled');
		if (typeof decision === 'number') {
			throw new MediaRefusal('throttled', { retryAfter: decision });
		}
	}

	const { request } = ctx;
	const type = essenceOf(request.headers.get('content-type') ?? '');
	if (!kind.accept.includes(type)) {
		throw new MediaRefusal('unsupported_type', { accept: kind.accept });
	}

	const header = request.headers.get('content-length');
	let declared: number | undefined;
	if (header !== null) {
		if (!/^\d+$/.test(header.trim())) throw new MediaRefusal('size_mismatch');
		declared = Number(header.trim());
		if (declared === 0) throw new MediaRefusal('empty_body');
		if (declared > kind.maxBytes) {
			throw new MediaRefusal('too_large', { limit: kind.maxBytes });
		}
	}

	if (request.body === null) throw new MediaRefusal('empty_body');
	const reader = request.body.getReader();
	try {
		const head = await readHead(reader, SNIFF_BYTES, timeoutMs);
		if (head.length === 0) throw new MediaRefusal('empty_body');
		const checked = kind.sniff === 'known' ? canSniff(type) : kind.sniff;
		if (checked && !sniffs(type, joined(head.chunks, head.length))) {
			throw new MediaRefusal('unsupported_type', { accept: kind.accept });
		}
		const key = newMediaKey();
		const params = { key: mediaObjectKey(kind.name, key) };
		if (declared !== undefined) {
			await store(bucket, params, resumed(head.chunks, reader), {
				type,
				size: declared,
				timeoutMs,
			});
			return { key, contentType: type, size: declared };
		}
		// The chunks go out as a stream of their own length: no joined copy,
		// so the peak is about `maxBytes`, once.
		const all = head.done
			? { chunks: head.chunks, length: head.length }
			: await collected(
					head.chunks,
					head.length,
					reader,
					kind.maxBytes,
					timeoutMs,
				);
		if (all.length > kind.maxBytes) {
			throw new MediaRefusal('too_large', { limit: kind.maxBytes });
		}
		await store(bucket, params, resumed(all.chunks), {
			type,
			size: all.length,
			timeoutMs,
		});
		return { key, contentType: type, size: all.length };
	} catch (error) {
		await reader.cancel().catch(() => undefined);
		throw error;
	}
}

/** Removes a file and its sizes. Deleting what is not there is a 204 too. */
export async function remove(
	ctx: MediaContext<object>,
	kind: MediaKind<object>,
	bucket: MediaBucket,
	key: string | undefined,
	timeoutMs: number,
): Promise<AnyReply> {
	if (!isMediaKey(key)) throw new MediaRefusal('not_found');
	if (kind.authorizeDelete === undefined) throw new MediaRefusal('not_found');
	if (!(await kind.authorizeDelete(ctx, key)))
		throw new MediaRefusal('forbidden');
	for (const size of [undefined, ...kind.sizes]) {
		await bucket.delete(
			{ key: mediaObjectKey(kind.name, key, size) },
			{ timeoutMs },
		);
	}
	return ctx.reply(204);
}
