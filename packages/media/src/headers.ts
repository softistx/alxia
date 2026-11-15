/** The headers of a served file. */

import type { OpenedObject } from '@softistx/s3';
import type { MediaKind } from './kind';
import { acceptsAny } from './kind-check';
import { canSniff } from './sniff';

/** A year: a key is fresh per upload, so what is under it never changes. */
const YEAR = 31_536_000;

/** What a bucket reports for an object put with no type. */
const UNTYPED = new Set(['application/octet-stream', 'binary/octet-stream']);

/** The types a browser may show in the page itself; the others are downloaded. */
const INLINE = new Set(['application/pdf']);

/**
 * What a kind that takes any type shows in the page: the types this package
 * knows a signature for (raster images, audio, video, PDF) and plain text,
 * by exact name. Any other, `+xml` and SVG types included, is a download.
 */
const isInlineSafe = (type: string) => canSniff(type) || type === 'text/plain';

/**
 * The type a file is served as: the one stored if the kind accepts it (or,
 * for a size, if its `renditions` make it; a size the app wrote, with no `renditions`, keeps its stored type when it is inline-safe), else, for an object stored without a type,
 * the kind's only type, else bytes.
 */
export function servedType(
	kind: MediaKind<never>,
	stored: string | undefined,
	sized = false,
): { type: string; known: boolean } {
	const essence = (stored ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
	const made = sized ? (kind.renditions?.types ?? []) : [];
	// A size the app wrote itself (no `renditions`) is trusted for its stored type, as a wildcard kind's files are.
	const appWritten = sized && kind.renditions === undefined;
	if (
		acceptsAny(kind.accept) ||
		(appWritten && essence !== '' && isInlineSafe(essence))
	) {
		return essence !== '' && isInlineSafe(essence)
			? { type: essence, known: true }
			: { type: 'application/octet-stream', known: false };
	}
	if (
		essence !== '' &&
		(kind.accept.includes(essence) || made.includes(essence))
	) {
		return { type: essence, known: true };
	}
	// Only an object stored without a type (a bucket gives none a generic
	// binary type) takes the kind's single type; one stored as another type
	// stays bytes to download.
	if (
		(essence === '' || UNTYPED.has(essence)) &&
		kind.accept.length === 1 &&
		kind.accept[0] !== undefined
	) {
		return { type: kind.accept[0], known: true };
	}
	return { type: 'application/octet-stream', known: false };
}

/**
 * The headers every answer about a file carries: how long it is kept, that
 * the browser must not guess its type, who may embed it, and a CSP that
 * leaves a document opened directly no script and no network.
 */
export function mediaHeaders(
	kind: MediaKind<never>,
	opened: Pick<OpenedObject, 'eTag' | 'lastModified' | 'contentType'>,
	sized = false,
): Headers {
	const headers = new Headers();
	const { type, known } = servedType(kind, opened.contentType, sized);
	headers.set('content-type', type);
	headers.set(
		'cache-control',
		kind.cacheControl ??
			(kind.public
				? `public, max-age=${YEAR}, immutable`
				: `private, max-age=${YEAR}, immutable`),
	);
	headers.set('x-content-type-options', 'nosniff');
	headers.set(
		'cross-origin-resource-policy',
		kind.public ? 'cross-origin' : 'same-origin',
	);
	headers.set('content-security-policy', "sandbox; default-src 'none'");
	headers.set('accept-ranges', 'bytes');
	const forced =
		kind.attachment === true ||
		(Array.isArray(kind.attachment) && kind.attachment.includes(type));
	if (!known || forced) headers.set('content-disposition', 'attachment');
	else if (INLINE.has(type)) headers.set('content-disposition', 'inline');
	if (opened.eTag) headers.set('etag', opened.eTag);
	if (opened.lastModified) {
		headers.set('last-modified', opened.lastModified.toUTCString());
	}
	return headers;
}
