/** `PUT` and `DELETE`: a body streamed into the bucket under a fresh key. */

import type { AnyReply } from '@alxia/core';
import { S3Error } from '@softistx/s3';
import { collected, joined, readHead, resumed } from './body';
import type { MediaBucket } from './bucket';
import { isMediaKey, type MediaPlace, newMediaKey } from './key';
import { essenceOf, type MediaContext, type MediaKind } from './kind';
import { acceptsAny, isWellFormedType } from './kind-check';
import { MediaRefusal, refusalOfVerdict } from './refusal';
import { removeAll, storeRenditions } from './rendition';
import { canSniff, SNIFF_BYTES, sniffs } from './sniff';

/** What a successful upload answers: the key to keep, never a URL. */
export interface MediaUpload {
	readonly key: string;
	readonly contentType: string;
	readonly size: number;
}

/** What a write needs beside the kind: the bucket, its deadline, and where this request's objects live. */
export interface Writing {
	readonly bucket: MediaBucket;
	readonly timeoutMs: number;
	readonly place: MediaPlace;
}

/** An upload as the response hook is given it: what the `PUT` answers by default, and the sizes stored. */
export interface MediaUploaded extends MediaUpload {
	/** The kind's name. */
	readonly kind: string;
	/** The sizes stored for this file, in the order they were made (none for a kind without `renditions`). */
	readonly sizes: readonly string[];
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
 * `renditions`, what it makes of it (see `storeRenditions`). For a kind with
 * `keepOriginal: false` the body is never stored, only what is made of it.
 * `answer` shapes the response from the finished upload; if it throws, what
 * was stored is removed.
 */
export async function upload(
	ctx: MediaContext<object>,
	kind: MediaKind<object>,
	writing: Writing,
	answer?: (uploaded: MediaUploaded) => unknown,
): Promise<unknown> {
	const { bucket, timeoutMs, place } = writing;
	const stored = await storeBody(ctx, kind, writing);
	const { bytes: held, ...result } = stored;
	const { renditions } = kind;
	let sizes: string[] = [];
	let objects = kind.keepOriginal ? [place(result.key)] : [];
	if (renditions !== undefined) {
		const made = await storeRenditions(
			bucket,
			{ ...kind, renditions },
			result,
			{
				timeoutMs,
				place,
				request: ctx.request,
				...(held !== undefined && { held }),
			},
		);
		sizes = made.sizes;
		objects = made.objects;
	}
	if (answer === undefined) return result;
	try {
		return await answer({ ...result, kind: kind.name, sizes });
	} catch (error) {
		await removeAll(bucket, objects, timeoutMs);
		throw error;
	}
}

/**
 * The permission, throttle, type, declared length and quota checks, in that order,
 * before a byte of the body is read.
 */
async function admitted(
	ctx: MediaContext<object>,
	kind: MediaKind<object>,
): Promise<{ type: string; declared: number | undefined }> {
	const denied = refusalOfVerdict(
		await kind.authorizeWrite(ctx),
		new MediaRefusal('forbidden'),
	);
	if (denied !== undefined) throw denied;
	if (kind.throttle !== undefined) {
		const decision = await kind.throttle(ctx);
		if (decision === false) throw new MediaRefusal('throttled');
		if (typeof decision === 'number') {
			throw new MediaRefusal('throttled', { retryAfter: decision });
		}
	}
	const { request } = ctx;
	const declaredType = essenceOf(request.headers.get('content-type') ?? '');
	const any = acceptsAny(kind.accept);
	const type =
		any && declaredType === '' ? 'application/octet-stream' : declaredType;
	if (any ? !isWellFormedType(type) : !kind.accept.includes(type)) {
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
	if (kind.quota !== undefined) {
		const over = refusalOfVerdict(
			await kind.quota(ctx, { declared, type }),
			new MediaRefusal('forbidden'),
		);
		if (over !== undefined) throw over;
	}
	return { type, declared };
}

/** The whole body, held in memory: what `head` read plus the rest, refused past `maxBytes`. */
async function held(
	head: Awaited<ReturnType<typeof readHead>>,
	reader: ReadableStreamDefaultReader<Uint8Array>,
	kind: MediaKind<object>,
	timeoutMs: number,
): Promise<{ chunks: readonly Uint8Array[]; length: number }> {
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
	return all;
}

/**
 * Stores the request's body as a new file of `kind`. In order: the caller
 * may write, the kind's throttle lets it through (before a byte is read),
 * the type is one the kind accepts, the declared length is within the
 * limit, the kind's quota (given that declared length, still before a byte
 * is read) lets it through, the first bytes are the type's. A body that declares its length
 * streams straight into the bucket; one that does not is held in memory up
 * to the kind's `maxBytes` (and refused past it), because the bucket needs
 * the length before the first byte; so is every body of a kind with
 * `keepOriginal: false`, which is never stored. Reading the body has an idle
 * deadline, `timeoutMs`, restarted at each chunk: a client that stalls is
 * refused `stalled` (408), and nothing is stored.
 */
async function storeBody(
	ctx: MediaContext<object>,
	kind: MediaKind<object>,
	{ bucket, timeoutMs, place }: Writing,
): Promise<MediaUpload & { readonly bytes?: Uint8Array }> {
	const { type, declared } = await admitted(ctx, kind);
	if (ctx.request.body === null) throw new MediaRefusal('empty_body');
	const reader = ctx.request.body.getReader();
	try {
		const head = await readHead(reader, SNIFF_BYTES, timeoutMs);
		if (head.length === 0) throw new MediaRefusal('empty_body');
		const checked =
			kind.sniff === 'known' || acceptsAny(kind.accept)
				? kind.sniff !== false && canSniff(type)
				: kind.sniff;
		if (checked && !sniffs(type, joined(head.chunks, head.length))) {
			throw new MediaRefusal('unsupported_type', { accept: kind.accept });
		}
		const key = newMediaKey();
		const params = { key: place(key) };
		const result = (size: number) => ({ key, contentType: type, size });
		if (!kind.keepOriginal) {
			// Held in memory, never written: only what is made of it is.
			const all = await held(head, reader, kind, timeoutMs);
			if (declared !== undefined && all.length !== declared) {
				throw new MediaRefusal('size_mismatch');
			}
			return {
				...result(all.length),
				bytes: joined(all.chunks, all.length),
			};
		}
		const options = { type, timeoutMs };
		if (declared !== undefined) {
			const source = resumed(head.chunks, reader);
			await store(bucket, params, source, { ...options, size: declared });
			return result(declared);
		}
		// The chunks go out as a stream of their own length: no joined copy,
		// so the peak is about `maxBytes`, once.
		const all = await held(head, reader, kind, timeoutMs);
		await store(bucket, params, resumed(all.chunks), {
			...options,
			size: all.length,
		});
		return result(all.length);
	} catch (error) {
		await reader.cancel().catch(() => undefined);
		throw error;
	}
}

/** Removes a file and its sizes. Deleting what is not there is a 204 too. */
export async function remove(
	ctx: MediaContext<object>,
	kind: MediaKind<object>,
	key: string | undefined,
	{ bucket, timeoutMs, place }: Writing,
): Promise<AnyReply> {
	if (!isMediaKey(key)) throw new MediaRefusal('not_found');
	if (kind.authorizeDelete === undefined) throw new MediaRefusal('not_found');
	const denied = refusalOfVerdict(
		await kind.authorizeDelete(ctx, key),
		new MediaRefusal('forbidden'),
	);
	if (denied !== undefined) throw denied;
	for (const size of [undefined, ...kind.sizes]) {
		await bucket.delete({ key: place(key, size) }, { timeoutMs });
	}
	return ctx.reply(204);
}
