/**
 * Renditions made at upload: once a file of a kind with `renditions` is in
 * the bucket, its bytes are read back and handed to `make`, and what it
 * makes is stored under `<kind>/<key>/<size>` before the upload answers.
 * The routes stay read-only on `GET`: a size is served as it was stored.
 */

import type { MediaBucket } from './bucket';
import type { MediaKey, MediaPlace } from './key';
import { MediaRefusal } from './refusal';
import type { MediaUpload } from './write';

/** A file just stored, as `make` is given it. */
export interface MediaFile {
	readonly key: MediaKey;
	/** The type it was stored as, one of the kind's `accept`. */
	readonly contentType: string;
	readonly bytes: Uint8Array;
	/**
	 * The upload's request, for what the rendition depends on (a crop read
	 * from its query, who sends it). Its body has been read.
	 */
	readonly request: Request;
}

/** One rendition `make` gives: a size the kind lists, in a type `types` lists. */
export interface MediaRendition {
	readonly size: string;
	readonly contentType: string;
	readonly bytes: Uint8Array;
	/** The picture's width in pixels, when the rendition is one: set by `@softistx/alxia-media/image`, given to the `uploaded` hook. */
	readonly width?: number;
	/** The picture's height in pixels, like `width`. */
	readonly height?: number;
}

/** One stored rendition as the `uploaded` hook sees it: no bytes, its size, type and (for a picture) dimensions. */
export interface MediaStoredRendition {
	readonly size: string;
	readonly contentType: string;
	readonly width?: number;
	readonly height?: number;
}

/** What a kind makes of each upload. `@softistx/alxia-media/image` gives one for pictures. */
export interface MediaRenditions {
	/**
	 * The content types `make` gives, exact. A size is served as the type it
	 * was stored as when it is one of these or of `accept`.
	 */
	readonly types: readonly string[];
	/**
	 * A file extension (`'webp'`, no dot) that ends every rendition key:
	 * `<kind>/<key>/<size>.<extension>` instead of `<kind>/<key>/<size>`, on
	 * write, read and delete. For a bucket that already stores renditions that
	 * way. The original's key is unchanged, and so is the URL (`/<size>`).
	 * Not set (the default): no extension. Changing it moves every key, so
	 * the renditions already stored under the other form answer 404.
	 */
	readonly keyExtension?: string;
	/**
	 * Makes the renditions of a file just stored. A `MediaRefusal` it throws
	 * answers the upload (`unprocessable`, 422, for a picture that cannot be
	 * read; an `unsupported_type` is given the kind's `accept`); any other
	 * error is the app's (a 500). Either way, the file and whatever was
	 * stored of its renditions are removed.
	 *
	 * It need not make every size the kind lists: a size it leaves out is
	 * not stored, and answers 404 for that file, as a size added after the
	 * upload does.
	 */
	readonly make: (file: MediaFile) => Promise<readonly MediaRendition[]>;
}

/** What storing the renditions of one upload needs. */
interface Rendering {
	readonly name: string;
	readonly accept: readonly string[];
	readonly sizes: readonly string[];
	readonly renditions: MediaRenditions;
}

/** A refusal of `make` as the upload answers it: `unsupported_type` names `accept`. */
function answered(kind: Rendering, error: unknown): unknown {
	if (
		error instanceof MediaRefusal &&
		error.code === 'unsupported_type' &&
		error.details.accept === undefined
	) {
		return new MediaRefusal(
			'unsupported_type',
			{ ...error.details, accept: kind.accept },
			{ cause: error.cause ?? error },
		);
	}
	return error;
}

async function readBack(
	bucket: MediaBucket,
	key: string,
	timeoutMs: number,
): Promise<Uint8Array> {
	const opened = await bucket.open({ key }, { timeoutMs });
	if (opened === undefined) {
		throw new Error(
			`@softistx/alxia-media: ${key} was gone right after its upload`,
		);
	}
	return new Uint8Array(await new Response(opened.stream).arrayBuffer());
}

function checked(kind: Rendering, made: MediaRendition): MediaRendition {
	if (!kind.sizes.includes(made.size)) {
		throw new TypeError(
			`${kind.name}: renditions made the size ${JSON.stringify(made.size)}, which sizes does not list`,
		);
	}
	if (!kind.renditions.types.includes(made.contentType)) {
		throw new TypeError(
			`${kind.name}: renditions made a ${made.contentType}, which renditions.types does not list`,
		);
	}
	return made;
}

/**
 * Makes and stores the renditions of `upload`, and gives the sizes it
 * stored. The file is read back from the bucket, unless it was never stored
 * (`held`, a kind with `keepOriginal: false`). On any failure, removes the
 * file and every rendition key it started to write, then throws again.
 */
export async function storeRenditions(
	bucket: MediaBucket,
	kind: Rendering,
	upload: MediaUpload,
	options: {
		readonly timeoutMs: number;
		readonly place: MediaPlace;
		readonly request: Request;
		readonly held?: Uint8Array;
	},
): Promise<{
	readonly sizes: string[];
	readonly renditions: MediaStoredRendition[];
	readonly objects: string[];
}> {
	const { timeoutMs, place, request, held } = options;
	const written = held === undefined ? [place(upload.key)] : [];
	const sizes: string[] = [];
	const renditions: MediaStoredRendition[] = [];
	try {
		const bytes =
			held ?? (await readBack(bucket, place(upload.key), timeoutMs));
		const made = await kind.renditions.make({
			key: upload.key,
			contentType: upload.contentType,
			bytes,
			request,
		});
		for (const rendition of made.map((one) => checked(kind, one))) {
			const key = place(upload.key, rendition.size);
			written.push(key);
			await bucket.put({ key }, rendition.bytes, {
				type: rendition.contentType,
				timeoutMs,
			});
			sizes.push(rendition.size);
			renditions.push({
				size: rendition.size,
				contentType: rendition.contentType,
				...(rendition.width !== undefined && { width: rendition.width }),
				...(rendition.height !== undefined && { height: rendition.height }),
			});
		}
	} catch (error) {
		await removeAll(bucket, written, timeoutMs);
		throw answered(kind, error);
	}
	return { sizes, renditions, objects: written };
}

/** Removes `keys`, each failure ignored: this is the cleanup of a failure already being thrown. */
export async function removeAll(
	bucket: MediaBucket,
	keys: readonly string[],
	timeoutMs: number,
): Promise<void> {
	await Promise.all(
		keys.map((key) =>
			bucket.delete({ key }, { timeoutMs }).catch(() => undefined),
		),
	);
}
