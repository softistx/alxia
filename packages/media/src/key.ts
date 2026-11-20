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

/**
 * The bucket key of a stored file: `<kind>/<key>`, or `<kind>/<key>/<size>`.
 * It never adds a `keyExtension`; `mediaPlace` does.
 */
export function mediaObjectKey(
	kind: string,
	key: MediaKey,
	size?: string,
): string {
	return size === undefined ? `${kind}/${key}` : `${kind}/${key}/${size}`;
}

/**
 * Where the objects of one request live: `place(key)` or `place(key, size)`, a
 * bucket key. The original is never given an extension.
 */
export type MediaPlace = (key: MediaKey, size?: string) => string;

const PREFIX_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._=-]*$/;

/**
 * The folders a `keyPrefix` hook puts a request's objects under: segments
 * of letters, digits and `. _ = -` joined by `/`, no empty segment, no
 * leading or trailing `/`, no `.` or `..`. Anything else is the app's bug
 * and throws a `TypeError` (a 500): a prefix is never sanitised, since a
 * silent change could move a tenant's objects into another's folder.
 */
export function checkedPrefix(value: unknown): string | undefined {
	if (value === undefined || value === '') return undefined;
	const valid =
		typeof value === 'string' &&
		value
			.split('/')
			.every(
				(segment) =>
					PREFIX_SEGMENT.test(segment) && segment !== '.' && segment !== '..',
			);
	if (!valid) {
		throw new TypeError(
			`@softistx/alxia-media: keyPrefix gave ${JSON.stringify(value)}, which is not folders of letters, digits and . _ = - joined by "/"`,
		);
	}
	return value;
}

/**
 * `mediaObjectKey` under an optional prefix (`<prefix>/<kind>/<key>[/<size>]`).
 * With `extension` (`'webp'`), a size's key ends in it:
 * `<prefix>/<kind>/<key>/<size>.<extension>`; the original's does not.
 */
export function mediaPlace(
	kind: string,
	prefix?: string,
	extension?: string,
): MediaPlace {
	const folders = checkedPrefix(prefix);
	const suffix = extension === undefined ? '' : `.${extension}`;
	return (key, size) =>
		`${folders === undefined ? '' : `${folders}/`}${mediaObjectKey(kind, key, size === undefined ? undefined : `${size}${suffix}`)}`;
}
