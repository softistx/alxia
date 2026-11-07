/** `PUT` and `DELETE`: a body streamed into the bucket under a fresh key. */

import type { AnyReply } from '@alxia/core';
import type { MediaBucket } from './bucket';
import { isMediaKey, mediaObjectKey, newMediaKey } from './key';
import { essenceOf, type MediaContext, type MediaKind } from './kind';
import { MediaRefusal } from './refusal';
import { SNIFF_BYTES, sniffs } from './sniff';

/** What a successful upload answers: the key to keep, never a URL. */
export interface MediaUpload {
	readonly key: string;
	readonly contentType: string;
	readonly size: number;
}

/** The bytes of `chunks` as one array. */
function joined(chunks: readonly Uint8Array[], length: number): Uint8Array {
	const out = new Uint8Array(length);
	let at = 0;
	for (const chunk of chunks) {
		out.set(chunk, at);
		at += chunk.length;
	}
	return out;
}

/** Reads chunks until `bytes` are held, or the body ends. */
async function readHead(
	reader: ReadableStreamDefaultReader<Uint8Array>,
	bytes: number,
) {
	const chunks: Uint8Array[] = [];
	let length = 0;
	let done = false;
	while (length < bytes && !done) {
		const step = await reader.read();
		if (step.done) done = true;
		else if (step.value.length > 0) {
			chunks.push(step.value);
			length += step.value.length;
		}
	}
	return { chunks, length, done };
}

/** The chunks already read, then the rest of the body, as one stream. */
function resumed(
	chunks: readonly Uint8Array[],
	reader: ReadableStreamDefaultReader<Uint8Array>,
): ReadableStream<Uint8Array> {
	let next = 0;
	return new ReadableStream<Uint8Array>({
		async pull(controller) {
			const held = chunks[next];
			if (held !== undefined) {
				next += 1;
				controller.enqueue(held);
				return;
			}
			const step = await reader.read();
			if (step.done) controller.close();
			else controller.enqueue(step.value);
		},
		cancel: (reason) => reader.cancel(reason),
	});
}

/** Reads the rest of a body of unknown length, up to `limit` bytes in all. */
async function collected(
	held: readonly Uint8Array[],
	heldLength: number,
	reader: ReadableStreamDefaultReader<Uint8Array>,
	limit: number,
) {
	const chunks = [...held];
	let length = heldLength;
	for (;;) {
		const step = await reader.read();
		if (step.done) break;
		length += step.value.length;
		if (length > limit) {
			await reader.cancel().catch(() => undefined);
			throw new MediaRefusal('too_large', { limit });
		}
		chunks.push(step.value);
	}
	return joined(chunks, length);
}

/**
 * Stores the request's body as a new file of `kind`. In order: the caller
 * may write, the kind's throttle lets it through (before a byte is read),
 * the type is one the kind accepts, the declared length is within the
 * limit, the first bytes are the type's. A body that declares its length
 * streams straight into the bucket; one that does not is held in memory up
 * to the kind's `maxBytes` (and refused past it), because the bucket needs
 * the length before the first byte.
 */
export async function upload(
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
		const head = await readHead(reader, SNIFF_BYTES);
		if (head.length === 0) throw new MediaRefusal('empty_body');
		if (kind.sniff && !sniffs(type, joined(head.chunks, head.length))) {
			throw new MediaRefusal('unsupported_type', { accept: kind.accept });
		}
		const key = newMediaKey();
		const params = { key: mediaObjectKey(kind.name, key) };
		if (declared !== undefined) {
			await bucket.put(params, resumed(head.chunks, reader), {
				type,
				size: declared,
				timeoutMs,
			});
			return { key, contentType: type, size: declared };
		}
		const bytes = head.done
			? joined(head.chunks, head.length)
			: await collected(head.chunks, head.length, reader, kind.maxBytes);
		if (bytes.length > kind.maxBytes) {
			throw new MediaRefusal('too_large', { limit: kind.maxBytes });
		}
		await bucket.put(params, bytes, { type, timeoutMs });
		return { key, contentType: type, size: bytes.length };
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
