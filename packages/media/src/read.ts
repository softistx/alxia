/** `GET`: a stored file streamed to the client, with Range, ETag and 304. */

import type { AnyReply } from '@alxia/core';
import type { OpenedObject } from '@softistx/s3';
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
	const open = (wanted: RequestedRange | undefined) =>
		bucket.open(params, {
			timeoutMs,
			...(wanted !== undefined && { range: s3Range(wanted) }),
		});

	// `bytes=-0` asks for no byte at all: unsatisfiable, and only the size says by how much.
	if (range !== undefined && 'suffix' in range && range.suffix === 0) {
		const whole = await open(undefined);
		if (whole === undefined) throw notFound();
		await whole.stream.cancel();
		throw new MediaRefusal(
			'range_not_satisfiable',
			whole.size === undefined ? {} : { size: whole.size },
		);
	}

	let opened = await open(range);
	if (opened === undefined) throw notFound();

	// A conditional request is answered from the headers alone: the body is never read.
	if (matchesEtag(headers.get('if-none-match'), opened.eTag ?? '')) {
		await opened.stream.cancel();
		const notModified = mediaHeaders(kind, opened);
		for (const name of [
			'content-type',
			'accept-ranges',
			'content-disposition',
		]) {
			notModified.delete(name);
		}
		return ctx.reply(304, undefined, { headers: notModified });
	}

	// If-Range: the range holds only for the version the client has; keys are
	// immutable, so a mismatch is a client holding something else: the whole file.
	const ifRange = headers.get('if-range');
	if (
		range !== undefined &&
		ifRange !== null &&
		(opened.eTag === undefined || ifRange.trim() !== opened.eTag)
	) {
		await opened.stream.cancel();
		opened = (await open(undefined)) as OpenedObject | undefined;
		if (opened === undefined) throw notFound();
	}

	const out = mediaHeaders(kind, opened);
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
