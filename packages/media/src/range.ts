/** `Range` request headers, one byte range of them. */

/** A byte range as the header asked for it; `end` is inclusive, as written. */
export type RequestedRange =
	| { readonly start: number; readonly end?: number }
	| { readonly suffix: number };

/**
 * The range `Range: bytes=…` asks for, or `undefined` to serve the whole
 * object: no header, another unit, several ranges and a malformed spec are
 * all ignored, which HTTP allows (RFC 9110 14.2), never refused.
 */
export function parseRange(header: string | null): RequestedRange | undefined {
	if (header === null) return undefined;
	const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
	if (!match) return undefined;
	const [, first = '', last = ''] = match;
	if (first === '') {
		if (last === '') return undefined;
		const suffix = Number(last);
		return Number.isSafeInteger(suffix) ? { suffix } : undefined;
	}
	const start = Number(first);
	if (!Number.isSafeInteger(start)) return undefined;
	if (last === '') return { start };
	const end = Number(last);
	if (!Number.isSafeInteger(end) || end < start) return undefined;
	return { start, end };
}

/** `ETag` list matching for `If-None-Match`: weak comparison, `*` matches. */
export function matchesEtag(header: string | null, etag: string): boolean {
	if (header === null) return false;
	const strip = (tag: string) => tag.trim().replace(/^W\//, '');
	const mine = strip(etag);
	return header
		.split(',')
		.some((tag) => strip(tag) === '*' || strip(tag) === mine);
}
