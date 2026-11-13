/** `defineMediaKind`: what one kind of file is allowed, who may do what with it. */

import type { BaseContext, Empty } from '@alxia/core';
import { isMediaKindName, isMediaSize, type MediaKey } from './key';
import { checkRenditions, essenceOf, isExactType } from './kind-check';
import type { MediaVerdict } from './refusal';
import type { MediaRenditions } from './rendition';
import { canSniff } from './sniff';

export { essenceOf };

type MaybePromise<T> = T | Promise<T>;

/** What an upload declares before its body is read: the `quota` hook is given it. */
export interface MediaUploadIntent {
	/** The `Content-Length` the request declared, in bytes; `undefined` when it declared none. */
	readonly declared: number | undefined;
	/** The request's content type, without parameters (`image/png`). */
	readonly type: string;
}

/** What a kind's callbacks read: the request's context, and what the app's middlewares added before the routes. */
export type MediaContext<Requires extends object = Empty> = BaseContext &
	Requires;

/**
 * What a kind's `throttle` answers: `true` (or nothing) lets the upload
 * through; `false` refuses it 429; a number refuses it 429 with that many
 * seconds in `Retry-After`.
 */
export type ThrottleDecision = boolean | number | undefined | void;

interface KindBase<Requires extends object> {
	/**
	 * The kind's name: a URL segment and the bucket's folder
	 * (`<name>/<key>`). Lower-case words and digits joined by hyphens.
	 */
	readonly name: string;
	/** The content types an upload may have, exact (`image/png`), no wildcard. */
	readonly accept: readonly string[];
	/** The most bytes an upload may have. */
	readonly maxBytes: number;
	/**
	 * Whether the caller may upload this kind; `false` is a 403. It may
	 * answer a `MediaDenial` instead (`{ code: 'quota', status: 402 }`).
	 */
	readonly authorizeWrite: (
		ctx: MediaContext<Requires>,
	) => MaybePromise<MediaVerdict>;
	/**
	 * Whether the caller may delete a file of this kind. Declaring it mounts
	 * `DELETE <prefix>/<kind>/<key>`; `false` is a 403. Without it, no DELETE.
	 * It may answer a `MediaDenial` instead, a refusal of the app's own with
	 * its status: `{ code: 'in_use', status: 409 }` when a record still
	 * points at the file.
	 */
	readonly authorizeDelete?: (
		ctx: MediaContext<Requires>,
		key: MediaKey,
	) => MaybePromise<MediaVerdict>;
	/**
	 * Called once the upload is permitted, before a byte of the body is read:
	 * count it against the account's limit here. See `ThrottleDecision`.
	 */
	readonly throttle?: (
		ctx: MediaContext<Requires>,
	) => MaybePromise<ThrottleDecision>;
	/**
	 * Called once the upload is permitted, throttled, of an accepted type and
	 * within `maxBytes` by its declared length, and still before a byte of the
	 * body is read: refuse an upload over the account's storage quota here.
	 * `upload.declared` is the declared `Content-Length` (`undefined` when the
	 * request declared none); `ctx.request` is the request. `true` lets it
	 * through, `false` is a 403, a `MediaDenial` is answered as it says
	 * (`{ code: 'quota_exceeded', status: 402 }`).
	 */
	readonly quota?: (
		ctx: MediaContext<Requires>,
		upload: MediaUploadIntent,
	) => MaybePromise<MediaVerdict>;
	/**
	 * Named renditions stored beside the file (`<kind>/<key>/<size>`), served
	 * by `GET <prefix>/<kind>/<key>/<size>`. A `GET` never makes one: the
	 * upload does, through `renditions`, or the app writes them. A size not
	 * listed is a 404.
	 */
	readonly sizes?: readonly string[];
	/**
	 * What each upload is made into, stored under its `sizes` before the
	 * `PUT` answers. `withImageRendition` from `@alxia/media/image` gives one.
	 */
	readonly renditions?: MediaRenditions;
	/**
	 * Whether the uploaded file itself is stored (default `true`). `false`
	 * stores the renditions alone: the body is held in memory (up to
	 * `maxBytes`), handed to `renditions`, and never written, so its
	 * metadata (EXIF, GPS) never reaches the bucket; `GET <kind>/<key>` is a
	 * 404 and only the sizes are served. Needs `renditions`.
	 */
	readonly keepOriginal?: boolean;
	/**
	 * The `Cache-Control` of this kind's 200, 206 and 304 answers. By default
	 * `private, max-age=31536000, immutable` (`public, …` for a public kind).
	 * For content a reader may lose access to, `'private, no-cache'` makes the
	 * browser revalidate on every use: `authorizeRead` runs each time, and the
	 * ETag lets it answer a cheap 304. Refusals stay `no-store`.
	 */
	readonly cacheControl?: string;
	/**
	 * Whether an upload's first bytes must be those of its declared type
	 * (default `true`, which refuses a kind accepting a type with no
	 * signature). `'known'` checks the types this package has a signature
	 * for and takes the others in `accept` as declared (docx, xlsx, ...).
	 * `false` checks none.
	 */
	readonly sniff?: boolean | 'known';
}

/** What `defineMediaKind` takes: a private kind names who may read; a public one says so. */
export type MediaKindInput<Requires extends object = Empty> =
	KindBase<Requires> &
		(
			| {
					readonly public?: false;
					/**
					 * Whether the caller may read the file under `key`. `false` is a
					 * 404, the answer for a file that is not there. A `MediaDenial` is
					 * answered as it says.
					 */
					readonly authorizeRead: (
						ctx: MediaContext<Requires>,
						key: MediaKey,
					) => MaybePromise<MediaVerdict>;
			  }
			| {
					/** Anyone may read it, with no check: served `public`, readable cross-origin. */
					readonly public: true;
					readonly authorizeRead?: undefined;
			  }
		);

/** A kind, as `mediaRoutes` takes it. */
export interface MediaKind<Requires extends object = Empty> {
	readonly name: string;
	readonly accept: readonly string[];
	readonly maxBytes: number;
	readonly public: boolean;
	readonly sniff: boolean | 'known';
	readonly sizes: readonly string[];
	readonly renditions: MediaRenditions | undefined;
	readonly keepOriginal: boolean;
	/** The kind's own `Cache-Control`, or `undefined` for the default. */
	readonly cacheControl: string | undefined;
	readonly authorizeWrite: (
		ctx: MediaContext<Requires>,
	) => MaybePromise<MediaVerdict>;
	readonly authorizeRead: (
		ctx: MediaContext<Requires>,
		key: MediaKey,
	) => MaybePromise<MediaVerdict>;
	readonly authorizeDelete:
		| ((
				ctx: MediaContext<Requires>,
				key: MediaKey,
		  ) => MaybePromise<MediaVerdict>)
		| undefined;
	readonly throttle:
		| ((ctx: MediaContext<Requires>) => MaybePromise<ThrottleDecision>)
		| undefined;
	readonly quota:
		| ((
				ctx: MediaContext<Requires>,
				upload: MediaUploadIntent,
		  ) => MaybePromise<MediaVerdict>)
		| undefined;
}

/**
 * A kind of file: its name, the types and size it takes, and who may
 * write, read and delete it. Throws at declaration on anything that would
 * make the routes unsafe: a bad name, an empty `accept`, a type this package
 * cannot sniff (unless `sniff: false` or `'known'`), a limit that is not a positive
 * integer.
 *
 * ```ts
 * const avatars = defineMediaKind<{ viewer: Viewer }>({
 *   name: 'avatars',
 *   accept: ['image/png', 'image/jpeg', 'image/webp'],
 *   maxBytes: 2 * 1024 * 1024,
 *   authorizeWrite: ({ viewer }) => viewer.canUpload,
 *   authorizeRead: () => true,
 * });
 * ```
 */
export function defineMediaKind<Requires extends object = Empty>(
	input: MediaKindInput<Requires>,
): MediaKind<Requires> {
	if (!isMediaKindName(input.name)) {
		throw new TypeError(
			`defineMediaKind(): the name ${JSON.stringify(input.name)} must be lower-case words and digits joined by hyphens, starting with a letter`,
		);
	}
	const where = `defineMediaKind(${JSON.stringify(input.name)})`;
	if (!Number.isSafeInteger(input.maxBytes) || input.maxBytes < 1) {
		throw new TypeError(
			`${where}: maxBytes must be a whole number of bytes, 1 or more`,
		);
	}
	if (input.accept.length === 0) {
		throw new TypeError(`${where}: accept lists no content type`);
	}
	const sniff = input.sniff ?? true;
	const accept = input.accept.map((type) => {
		const essence = essenceOf(type);
		if (!isExactType(type)) {
			throw new TypeError(
				`${where}: ${JSON.stringify(type)} is not an exact content type (no wildcard, no parameters)`,
			);
		}
		if (sniff === true && !canSniff(essence)) {
			throw new TypeError(
				`${where}: no signature is known for ${essence}; pass sniff: 'known' to check only the types that have one, or sniff: false to take it unverified`,
			);
		}
		return essence;
	});
	const sizes = input.sizes ?? [];
	for (const size of sizes) {
		if (!isMediaSize(size)) {
			throw new TypeError(
				`${where}: the size ${JSON.stringify(size)} is not a name`,
			);
		}
	}
	checkRenditions(where, sizes, input.renditions);
	if (input.keepOriginal === false && input.renditions === undefined) {
		throw new TypeError(
			`${where}: keepOriginal: false needs renditions, or nothing would be stored`,
		);
	}
	if (
		input.cacheControl !== undefined &&
		(typeof input.cacheControl !== 'string' ||
			input.cacheControl.trim() === '' ||
			/[\r\n]/.test(input.cacheControl))
	) {
		throw new TypeError(
			`${where}: cacheControl must be a non-empty Cache-Control value on one line`,
		);
	}
	const isPublic = input.public === true;
	if (!isPublic && typeof input.authorizeRead !== 'function') {
		throw new TypeError(`${where}: give authorizeRead, or public: true`);
	}
	return {
		name: input.name,
		accept: [...new Set(accept)],
		maxBytes: input.maxBytes,
		public: isPublic,
		sniff,
		sizes: [...sizes],
		renditions: input.renditions,
		keepOriginal: input.keepOriginal !== false,
		cacheControl: input.cacheControl,
		authorizeWrite: input.authorizeWrite,
		authorizeRead: input.authorizeRead ?? (() => true),
		authorizeDelete: input.authorizeDelete,
		throttle: input.throttle,
		quota: input.quota,
	};
}
