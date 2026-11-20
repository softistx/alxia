/** `GET`: a stored file streamed to the client, with Range, ETag and 304. */

import type { AnyReply } from '@softistx/alxia';
import { type OpenedObject, S3Error } from '@softistx/s3';
import type { MediaBucket } from './bucket';
import { mediaHeaders } from './headers';
import { isMediaKey, type MediaPlace } from './key';
import type { MediaContext, MediaKind } from './kind';
import { matchesEtag, parseRange, type RequestedRange } from './range';
import { MediaRefusal, refusalOfVerdict } from './refusal';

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
	readonly ifRange: string | null;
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

const mismatched = (ifRange: string | null, object: OpenedObject): boolean =>
	ifRange !== null &&
	(object.eTag === undefined || ifRange.trim() !== object.eTag);

/**
 * A Range the object cannot satisfy: the whole file decides. A matching
 * If-None-Match is a 304 (RFC 9110 13.2.2); an If-Range that is not the
 * file's ETag voids the Range, so the answer is the whole file, a 200 (13.1.5);
 * otherwise the Range stands and `unsatisfiable()` throws the 416.
 */
async function whole(
	serving: Serving,
	unsatisfiable: (size: number | undefined) => never,
): Promise<{ readonly object: OpenedObject } | { readonly reply: AnyReply }> {
	const all = await serving.open(undefined);
	if (all === undefined) throw notFound();
	const same = await notModified(serving, all);
	if (same !== undefined) return { reply: same };
	if (mismatched(serving.ifRange, all)) return { object: all };
	await all.stream.cancel();
	return unsatisfiable(all.size);
}

/**
 * The object for `range`, or the reply that answers before it.
 * If-None-Match is evaluated before Range (RFC 9110 13.2.2): a matching
 * ETag with an unsatisfiable range is a 304, not a 416.
 */
async function opening(
	serving: Serving,
	range: RequestedRange | undefined,
): Promise<{ readonly object: OpenedObject } | { readonly reply: AnyReply }> {
	// `bytes=-0` asks for no byte at all: unsatisfiable, and only the size says by how much.
	if (range !== undefined && 'suffix' in range && range.suffix === 0) {
		return whole(serving, (size) => {
			throw new MediaRefusal(
				'range_not_satisfiable',
				size === undefined ? {} : { size },
			);
		});
	}
	let object: OpenedObject | undefined;
	try {
		object = await serving.open(range);
	} catch (error) {
		if (
			(serving.ifNoneMatch !== null || serving.ifRange !== null) &&
			error instanceof S3Error &&
			error.code === 'RANGE_NOT_SATISFIABLE'
		) {
			return whole(serving, () => {
				throw error;
			});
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
	place: MediaPlace,
): Promise<AnyReply> {
	const { key, size } = raw;
	if (!isMediaKey(key)) throw notFound();
	if (size !== undefined && !kind.sizes.includes(size)) throw notFound();
	if (!kind.public) {
		const denied = refusalOfVerdict(
			await kind.authorizeRead(ctx, key),
			notFound(),
		);
		if (denied !== undefined) throw denied;
	}

	const params = { key: place(key, size) };
	const headers = ctx.request.headers;
	const range = parseRange(headers.get('range'));
	const serving: Serving = {
		ctx,
		kind,
		sized: size !== undefined,
		ifNoneMatch: headers.get('if-none-match'),
		ifRange: headers.get('if-range'),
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
	if (
		range !== undefined &&
		opened.contentRange !== undefined &&
		mismatched(serving.ifRange, opened)
	) {
		await opened.stream.cancel();
		const whole = await serving.open(undefined);
		if (whole === undefined) throw notFound();
		opened = whole;
	}
	return streamed(serving, opened);
}
