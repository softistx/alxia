/** `GET`: a stored file streamed to the client, with Range, ETag and 304. */

import type { AnyReply } from '@alxia/core';
import { type OpenedObject, S3Error } from '@softistx/s3';
import type { MediaBucket } from './bucket';
import { mediaHeaders } from './headers';
import { isMediaKey, mediaObjectKey } from './key';
import type { MediaContext, MediaKind } from './kind';
import { matchesEtag, parseRange, type RequestedRange } from './range';
import { MediaRefusal } from './refusal';

const notFound = () => new MediaRefusal('not_found');

const s3Range = (range: RequestedRange | undefined) => {
	if (range === undefined) return undefined;
	if ('suffix' in range) return { suffix: range.suffix };
	return range.end === undefined
		? { start: range.start }
		: { start: range.start, end: range.end + 1 };
};

/** What serving one file needs once its key and its caller are checked. */
interface Serving {
	readonly ctx: MediaContext<object>;
	readonly kind: MediaKind<object>;
	/** Whether a size is read, not the file: its type may be one `renditions` make. */
	readonly sized: boolean;
	readonly open: (
		wanted: RequestedRange | undefined,
	) => Promise<OpenedObject | undefined>;
	readonly ifNoneMatch: string | null;
}

/** A conditional request is answered from the headers alone: the body is never read. */
async function notModified(
	{ ctx, kind, sized, ifNoneMatch }: Serving,
	found: OpenedObject,
): Promise<AnyReply | undefined> {
	if (!matchesEtag(ifNoneMatch, found.eTag ?? '')) return undefined;
	await found.stream.cancel();
	const out = mediaHeaders(kind, found, sized);
	for (const name of ['content-type', 'accept-ranges', 'content-disposition']) {
		out.delete(name);
	}
	return ctx.reply(304, undefined, { headers: out });
}

/** The whole file, when the client's ETag matches it; otherwise `undefined`. */
async function wholeIfUnchanged(
	serving: Serving,
): Promise<AnyReply | undefined> {
	const whole = await serving.open(undefined);
	if (whole === undefined) return undefined;
	const same = await notModified(serving, whole);
	if (same === undefined) await whole.stream.cancel();
	return same;
}

/**
 * The object for `range`, or the 304 that answers before it.
 * If-None-Match is evaluated before Range (RFC 9110 13.2.2): a matching
 * ETag with an unsatisfiable range is a 304, not a 416.
 */
async function opening(
	serving: Serving,
	range: RequestedRange | undefined,
): Promise<{ readonly object: OpenedObject } | { readonly reply: AnyReply }> {
	// `bytes=-0` asks for no byte at all: unsatisfiable, and only the size says by how much.
	if (range !== undefined && 'suffix' in range && range.suffix === 0) {
		const whole = await serving.open(undefined);
		if (whole === undefined) throw notFound();
		const same = await notModified(serving, whole);
		if (same !== undefined) return { reply: same };
		await whole.stream.cancel();
		throw new MediaRefusal(
			'range_not_satisfiable',
			whole.size === undefined ? {} : { size: whole.size },
		);
	}
	let object: OpenedObject | undefined;
	try {
		object = await serving.open(range);
	} catch (error) {
		if (
			serving.ifNoneMatch !== null &&
			error instanceof S3Error &&
			error.code === 'RANGE_NOT_SATISFIABLE'
		) {
			const same = await wholeIfUnchanged(serving);
			if (same !== undefined) return { reply: same };
		}
		throw error;
	}
	if (object === undefined) throw notFound();
	const same = await notModified(serving, object);
	return same === undefined ? { object } : { reply: same };
}

/** The file, whole (200) or a range of it (206). */
function streamed(
	{ ctx, kind, sized }: Serving,
	opened: OpenedObject,
): AnyReply {
	const out = mediaHeaders(kind, opened, sized);
	if (opened.contentRange !== undefined) {
		out.set('content-range', opened.contentRange);
		if (opened.contentLength !== undefined) {
			out.set('content-length', String(opened.contentLength));
		}
		return ctx.reply(206, opened.stream, { headers: out });
	}
	const length = opened.size ?? opened.contentLength;
	if (length !== undefined) out.set('content-length', String(length));
	return ctx.reply(200, opened.stream, { headers: out });
}

/** Throws a refusal for anything that is not a file this caller may read. */
export async function serve(
	ctx: MediaContext<object>,
	kind: MediaKind<object>,
	bucket: MediaBucket,
	raw: { key: string | undefined; size: string | undefined },
	timeoutMs: number,
): Promise<AnyReply> {
	const { key, size } = raw;
	if (!isMediaKey(key)) throw notFound();
	if (size !== undefined && !kind.sizes.includes(size)) throw notFound();
	if (!kind.public && !(await kind.authorizeRead(ctx, key))) throw notFound();

	const params = { key: mediaObjectKey(kind.name, key, size) };
	const headers = ctx.request.headers;
	const range = parseRange(headers.get('range'));
	const serving: Serving = {
		ctx,
		kind,
		sized: size !== undefined,
		ifNoneMatch: headers.get('if-none-match'),
		open: (wanted) =>
			bucket.open(params, {
				timeoutMs,
				...(wanted !== undefined && { range: s3Range(wanted) }),
			}),
	};
	const first = await opening(serving, range);
	if ('reply' in first) return first.reply;
	let opened = first.object;

	// If-Range: the range holds only for the version the client has; keys are
	// immutable, so a mismatch is a client holding something else: the whole file.
	const ifRange = headers.get('if-range');
	if (
		range !== undefined &&
		ifRange !== null &&
		(opened.eTag === undefined || ifRange.trim() !== opened.eTag)
	) {
		await opened.stream.cancel();
		const whole = await serving.open(undefined);
		if (whole === undefined) throw notFound();
		opened = whole;
	}
	return streamed(serving, opened);
}
