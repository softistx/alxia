/**
 * Media keys. A key is what an upload answers and a record keeps: a fresh
 * lower-case UUID, never a URL. Anything else in a URL's key segment is a
 * 404 before the bucket is asked.
 */

const KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A key as the routes mint and read it: a lower-case UUID. */
export type MediaKey = string;

/** Whether `value` is a key `newMediaKey` could have made. */
export function isMediaKey(value: unknown): value is MediaKey {
	return typeof value === 'string' && KEY.test(value);
}

/** A fresh key. */
export function newMediaKey(): MediaKey {
	return crypto.randomUUID();
}

/** The name of a kind: lower-case words, digits and hyphens, starting with a letter. */
const KIND_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** Whether `value` can name a kind (it is a path segment and the bucket's folder). */
export function isMediaKindName(value: unknown): value is string {
	return typeof value === 'string' && KIND_NAME.test(value);
}

/** A named size of a stored file (`thumb`, `256`): lower-case words and digits, hyphens between. */
export function isMediaSize(value: unknown): value is string {
	return typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

/** The bucket key of a stored file: `<kind>/<key>`, or `<kind>/<key>/<size>`. */
export function mediaObjectKey(
	kind: string,
	key: MediaKey,
	size?: string,
): string {
	return size === undefined ? `${kind}/${key}` : `${kind}/${key}/${size}`;
}
