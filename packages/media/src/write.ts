/** `PUT` and `DELETE`: a body streamed into the bucket under a fresh key. */

import type { AnyReply } from '@softistx/alxia';
import { S3Error } from '@softistx/s3';
import { collected, joined, readHead, resumed } from './body';
import type { MediaBucket } from './bucket';
import { admitted } from './checks';
import { isMediaKey, type MediaPlace, newMediaKey } from './key';
import { keepsOriginal, type MediaContext, type MediaKind } from './kind';
import { acceptsAny } from './kind-check';
import { MediaRefusal, refusalOfVerdict } from './refusal';
import {
	type MediaStoredRendition,
	removeAll,
	storeRenditions,
} from './rendition';
import { LONGEST_DELAY } from './scan-check';
import { openScan, type UploadScan } from './scan-session';
import type { MediaScanOutcome, MediaScanStatus } from './scan-types';
import { canSniff, SNIFF_BYTES, sniffs } from './sniff';

/** What a successful upload answers: the key to keep, never a URL. */
export interface MediaUpload {
	readonly key: string;
	readonly contentType: string;
	readonly size: number;
	/** What became of the scan, for a kind with `scan`; absent otherwise. */
	readonly scan?: MediaScanStatus;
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
	/**
	 * The same renditions with their type and, for a picture made by
	 * `@softistx/alxia-media/image` (or a `make` that sets them), `width` and `height`
	 * in pixels, in the order of `sizes`. Empty for a kind without `renditions`.
	 */
	readonly renditions: readonly MediaStoredRendition[];
}

/**
 * Streams a body into the bucket. The bucket's idle deadline covers the
 * client too, since it waits on the body: a `TIMEOUT` that fell while the
 * body waited on the client is the client's stall, refused `stalled`. A
 * scanned body times its client itself, and fails with its own refusal.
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
		const refused = source.refused();
		if (refused !== undefined) throw refused.error;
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
	const { bytes: held, outcome, ...file } = stored;
	const result: MediaUpload = {
		...file,
		...(outcome !== undefined && { scan: outcome.status as MediaScanStatus }),
	};
	const { renditions } = kind;
	let sizes: string[] = [];
	let made: MediaStoredRendition[] = [];
	const keeps = keepsOriginal(kind, result.contentType);
	let objects = keeps ? [place(result.key)] : [];
	if (
		renditions !== undefined &&
		kind.renditionTypes.includes(result.contentType)
	) {
		const done = await storeRenditions(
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
		sizes = done.sizes;
		made = done.renditions;
		objects = done.objects;
	}
	try {
		if (outcome !== undefined) await kind.scan?.scanned?.(ctx, outcome);
		if (answer === undefined) return result;
		return await answer({
			...result,
			kind: kind.name,
			sizes,
			renditions: made,
		});
	} catch (error) {
		await removeAll(bucket, objects, timeoutMs);
		throw error;
	}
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
 *
 * A kind with `scan` feeds the scanner as the body streams into the bucket,
 * or before the first write when the body is held, and returns the verdict.
 */
async function storeBody(
	ctx: MediaContext<object>,
	kind: MediaKind<object>,
	{ bucket, timeoutMs, place }: Writing,
): Promise<
	MediaUpload & {
		readonly bytes?: Uint8Array;
		readonly outcome?: MediaScanOutcome;
	}
> {
	const { type, declared } = await admitted(ctx, kind);
	if (ctx.request.body === null) throw new MediaRefusal('empty_body');
	const reader = ctx.request.body.getReader();
	let scan: UploadScan | undefined;
	/** A scanned object to remove if the upload then fails. */
	let written: string | undefined;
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
		if (kind.scan !== undefined) {
			keepOpen(ctx, timeoutMs + kind.scan.timeoutMs);
			scan = await openScan(ctx, kind.scan);
		}
		/** The verdict on a body of `size` bytes, as `outcome`. */
		const scanned = async (size: number) => ({
			...result(size),
			...(scan !== undefined && {
				outcome: await scan.verdict(result(size)),
			}),
		});
		if (!keepsOriginal(kind, type)) {
			// Held in memory, never written: only what is made of it is.
			const all = await held(head, reader, kind, timeoutMs);
			if (declared !== undefined && all.length !== declared) {
				throw new MediaRefusal('size_mismatch');
			}
			await feed(scan, all.chunks);
			return {
				...(await scanned(all.length)),
				bytes: joined(all.chunks, all.length),
			};
		}
		const options = { type, timeoutMs };
		if (declared !== undefined) {
			const tapped = scan && { tap: scan.write, idleMs: timeoutMs };
			const source = resumed(head.chunks, reader, tapped);
			if (scan !== undefined) written = params.key;
			await store(bucket, params, source, {
				...options,
				size: declared,
				// The bucket waits on the scanner too, through the body.
				...(kind.scan && {
					timeoutMs: Math.min(LONGEST_DELAY, timeoutMs + kind.scan.timeoutMs),
				}),
			});
			return await scanned(declared);
		}
		// The chunks go out as a stream of their own length: no joined copy,
		// so the peak is about `maxBytes`, once.
		const all = await held(head, reader, kind, timeoutMs);
		await feed(scan, all.chunks);
		const done = await scanned(all.length);
		if (scan !== undefined) written = params.key;
		await store(bucket, params, resumed(all.chunks), {
			...options,
			size: all.length,
		});
		return done;
	} catch (error) {
		await reader.cancel().catch(() => undefined);
		if (written !== undefined) {
			await removeAll(bucket, [written], timeoutMs);
		}
		throw error;
	} finally {
		scan?.close();
	}
}

/** Feeds a body already held to its scan. */
async function feed(
	scan: UploadScan | undefined,
	chunks: readonly Uint8Array[],
): Promise<void> {
	if (scan === undefined) return;
	for (const chunk of chunks) await scan.write(chunk);
}

/**
 * Gives the request the idle time a wait on the scanner may take, in the
 * place of the server's `idleTimeout`; none when Bun's 255 s cannot hold it.
 */
function keepOpen(ctx: MediaContext<object>, waitMs: number): void {
	const seconds = Math.ceil(waitMs / 1000) + 5;
	ctx.timeout(seconds > 255 ? 0 : seconds);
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
