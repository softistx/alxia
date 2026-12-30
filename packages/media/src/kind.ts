/** `defineMediaKind`: what one kind of file is allowed, who may do what with it. */

import type { BaseContext, Empty } from '@softistx/alxia';
import { isMediaKindName, isMediaSize, type MediaKey } from './key';
import {
	type ANY_TYPE,
	acceptsAny,
	checkAccept,
	checkRenditions,
	essenceOf,
} from './kind-check';
import type { MediaVerdict } from './refusal';
import type { MediaRenditions } from './rendition';
import { checkScan } from './scan-check';
import type { MediaScan, MediaScanSettings } from './scan-types';

export { essenceOf };

import type {
	MaybePromise,
	MediaQuota,
	MediaThrottle,
	MediaUploadIntent,
	ThrottleDecision,
} from './kind-callbacks';

export type { MediaUploadIntent, ThrottleDecision };

/** What a kind's callbacks read: the request's context, and what the app's middlewares added before the routes. */
export type MediaContext<Requires extends object = Empty> = BaseContext &
	Requires;

interface KindBase<Requires extends object> {
	/**
	 * The kind's name: a URL segment and the bucket's folder
	 * (`<name>/<key>`). Lower-case words and digits joined by hyphens.
	 */
	readonly name: string;
	/**
	 * The content types an upload may have, exact (`image/png`), no partial
	 * wildcard. `'*'` alone takes any type: a type with a known signature is
	 * checked against it, any other is stored as declared (`application/octet-stream`
	 * when the upload declares none), and a file whose type is not an
	 * inline-safe one (image, audio, video, PDF, plain text) is served as
	 * `application/octet-stream` with `Content-Disposition: attachment`.
	 */
	readonly accept: readonly string[] | typeof ANY_TYPE;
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
	readonly throttle?: MediaThrottle<MediaContext<Requires>>;
	/**
	 * Called after the type and declared-length checks, before a byte of the
	 * body is read: refuse an upload over a storage quota here. See
	 * `MediaQuota`; `false` is a 403, a `MediaDenial` is answered as it says.
	 */
	readonly quota?: MediaQuota<MediaContext<Requires>>;
	/**
	 * Scans each upload for malware before its key is answered, with the
	 * scanner you give (`createScanner()` from `@softistx/scan`, say). An
	 * infected file is refused 422 `infected` and removed. Without it, nothing
	 * is scanned. See `MediaScan`.
	 */
	readonly scan?: MediaScan<MediaContext<Requires>>;
	/**
	 * Named renditions stored beside the file (`<kind>/<key>/<size>`), served
	 * by `GET <prefix>/<kind>/<key>/<size>`. A `GET` never makes one: the
	 * upload does, through `renditions`, or the app writes them (names alone,
	 * on any kind, `accept: '*'` included: a worker stores each at
	 * `mediaPlace(kind, prefix)(key, size)`). A size not listed, or listed and
	 * not written yet, is a 404; the stored object's own type and ETag are served.
	 */
	readonly sizes?: readonly string[];
	/**
	 * What each upload is made into, stored under its `sizes` before the
	 * `PUT` answers. `withImageRendition` from `@softistx/alxia-media/image` gives one.
	 */
	readonly renditions?: MediaRenditions;
	/**
	 * Whether the uploaded file itself is stored (default `true`). `false`
	 * stores the renditions alone: the body is held in memory (up to
	 * `maxBytes`), handed to `renditions`, and never written, so its
	 * metadata (EXIF, GPS) never reaches the bucket; `GET <kind>/<key>` is a
	 * 404 and only the sizes are served. Needs `renditions`.
	 *
	 * A list of accepted types keeps the original of those types only, for
	 * a kind that takes images and PDFs: `keepOriginal: ['application/pdf']`
	 * stores the PDF's bytes and, for an image, only its renditions. See
	 * `renditionTypes` for the types `renditions` is run on.
	 */
	readonly keepOriginal?: boolean | readonly string[];
	/**
	 * The accepted types `renditions` is made from; the others are not
	 * handed to it. By default every accepted type, or, with a `keepOriginal`
	 * list, the accepted types that list leaves out (a PDF kept as it is,
	 * with no picture made of it). Every accepted type must be kept or listed
	 * here, or an upload of it would store nothing.
	 */
	readonly renditionTypes?: readonly string[];
	/**
	 * Forces `Content-Disposition: attachment` on this kind's files and sizes,
	 * so the browser downloads them instead of showing them: `true` for every
	 * type, or a list of accepted types (`['application/pdf']`). Without it, a
	 * PDF is served inline (under a sandbox CSP) and an image shows in the
	 * page; a type this package does not serve inline is always an attachment.
	 */
	readonly attachment?: boolean | readonly string[];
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
	/** The accepted types, or `['*']` for a kind that takes any. */
	readonly accept: readonly string[];
	readonly maxBytes: number;
	readonly public: boolean;
	readonly sniff: boolean | 'known';
	readonly sizes: readonly string[];
	readonly renditions: MediaRenditions | undefined;
	/** Whether every file's original is stored (`false` for a `keepOriginal` list or `false`). */
	readonly keepOriginal: boolean;
	/** The types whose original is stored when `keepOriginal` is `false`. */
	readonly keepOriginalTypes: readonly string[];
	/** The types `renditions` is made from. */
	readonly renditionTypes: readonly string[];
	/** The types always served as an attachment, or `true` for all. */
	readonly attachment: boolean | readonly string[];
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
	readonly throttle: MediaThrottle<MediaContext<Requires>> | undefined;
	readonly quota: MediaQuota<MediaContext<Requires>> | undefined;
	readonly scan: MediaScanSettings<MediaContext<Requires>> | undefined;
}

/** The normalised `keepOriginal`, `renditionTypes` and `attachment` of a kind. */
function storage(
	where: string,
	input: Pick<
		KindBase<never>,
		'keepOriginal' | 'renditionTypes' | 'attachment' | 'renditions'
	>,
	accept: readonly string[],
): {
	keepOriginal: boolean | string[];
	renditionTypes: string[];
	attachment: boolean | string[];
} {
	const listed = (option: string, value: unknown): string[] => {
		if (!Array.isArray(value)) {
			throw new TypeError(`${where}: ${option} must be a list of types`);
		}
		const types = value.map((type) => essenceOf(String(type)));
		for (const type of types) {
			if (!accept.includes(type)) {
				throw new TypeError(
					`${where}: ${option} lists ${type}, which accept does not take`,
				);
			}
		}
		return [...new Set(types)];
	};
	const {
		keepOriginal: kept,
		renditionTypes: made,
		attachment: forced,
	} = input;
	let keepOriginal: boolean | string[] = true;
	if (Array.isArray(kept)) {
		keepOriginal = listed('keepOriginal', kept);
		if (keepOriginal.length === 0) {
			throw new TypeError(
				`${where}: keepOriginal lists no type; use false to store no original`,
			);
		}
	} else if (kept === false) {
		keepOriginal = false;
	} else if (kept !== undefined && kept !== true) {
		throw new TypeError(
			`${where}: keepOriginal must be a boolean or a list of types`,
		);
	}
	const every = acceptsAny(accept) ? [] : accept;
	const renditionTypes =
		made === undefined
			? every.filter(
					(type) =>
						!Array.isArray(keepOriginal) || !keepOriginal.includes(type),
				)
			: listed('renditionTypes', made);
	if (keepOriginal !== true && input.renditions === undefined) {
		throw new TypeError(
			`${where}: keepOriginal: false needs renditions, or nothing would be stored`,
		);
	}
	if (keepOriginal !== true) {
		const kept = Array.isArray(keepOriginal) ? keepOriginal : [];
		for (const type of every) {
			if (!kept.includes(type) && !renditionTypes.includes(type)) {
				throw new TypeError(
					`${where}: an upload of ${type} would store nothing: keep it in keepOriginal or list it in renditionTypes`,
				);
			}
		}
	}
	let attachment: boolean | string[] = false;
	if (Array.isArray(forced)) attachment = listed('attachment', forced);
	else if (forced === true) attachment = true;
	else if (forced !== undefined && forced !== false) {
		throw new TypeError(
			`${where}: attachment must be a boolean or a list of types`,
		);
	}
	return { keepOriginal, renditionTypes, attachment };
}

/** Whether an upload of `type` to `kind` stores its own bytes. */
export function keepsOriginal(kind: MediaKind<never>, type: string): boolean {
	return kind.keepOriginal || kind.keepOriginalTypes.includes(type);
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
	const sniff = input.sniff ?? true;
	const accept = checkAccept(where, input.accept, sniff);
	const sizes = input.sizes ?? [];
	for (const size of sizes) {
		if (!isMediaSize(size)) {
			throw new TypeError(
				`${where}: the size ${JSON.stringify(size)} is not a name`,
			);
		}
	}
	if (acceptsAny(accept) && input.renditions) {
		throw new TypeError(
			`${where}: accept: '*' takes no renditions, they need the types they are made from; sizes alone are fine, the app writes them`,
		);
	}
	checkRenditions(where, sizes, input.renditions);
	const { keepOriginal, renditionTypes, attachment } = storage(
		where,
		input,
		accept,
	);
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
		keepOriginal: keepOriginal === true,
		keepOriginalTypes: Array.isArray(keepOriginal) ? keepOriginal : [],
		renditionTypes,
		attachment,
		cacheControl: input.cacheControl,
		authorizeWrite: input.authorizeWrite,
		authorizeRead: input.authorizeRead ?? (() => true),
		authorizeDelete: input.authorizeDelete,
		throttle: input.throttle,
		quota: input.quota,
		scan: checkScan(where, input.scan),
	};
}
