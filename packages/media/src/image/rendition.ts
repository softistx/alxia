/** `withImageRendition`: the sizes of an image kind, made at upload. */

import { MediaRefusal } from '../refusal';
import type { MediaRendition, MediaRenditions } from '../rendition';
import { image } from './peer';

/** What `withImageRendition` takes. */
export interface ImageRenditionOptions {
	/**
	 * The square sides to make, in pixels: unique whole numbers, 1 to 4096.
	 * Each is a size named by its number: `sizes: [256, 64]` serves
	 * `/<key>/256` and `/<key>/64`.
	 */
	readonly sizes?: readonly number[];
	/**
	 * The whole picture besides (or instead of) the squares: kept in full
	 * with its aspect ratio, so that its longer side is at most `maxSide`
	 * (1 to 8192) and never enlarged, a picture already within it keeping its
	 * size. Every metadata is stripped and the EXIF rotation applied. Stored
	 * under the size `full` (`GET /<key>/full`), in `format`. `sizes` may be
	 * left out when `full` is set.
	 */
	readonly full?: ImageFull;
	/** What each size is stored as: `'png'` (default) or `'webp'`. */
	readonly format?: 'png' | 'webp';
	/**
	 * Ends each rendition's bucket key in the format's extension:
	 * `<kind>/<key>/256.webp` instead of `<kind>/<key>/256` (`.png` for the
	 * default format). For a bucket that already stores renditions that way.
	 * The URL stays `/<key>/256` and the original's key is unchanged. Off by
	 * default.
	 */
	readonly keyExtension?: boolean;
	/**
	 * How a square size is made: `'cover'` (default) keeps the centred square
	 * of the short side; `'inside'` keeps the whole picture, its aspect ratio
	 * kept, within a `size` x `size` box, and never enlarges it. A crop does not
	 * apply to `'inside'` (a `TypeError` with both).
	 */
	readonly fit?: 'cover' | 'inside';
	/**
	 * Whether a picture smaller than a size is enlarged to it (default `true`).
	 * `false` makes the size at the picture's own side instead (the square a
	 * 20 px picture gives for 256 is 20 px), so a thumbnail is never blown up;
	 * `minSide` still refuses a picture that is too small. Not needed with
	 * `fit: 'inside'`, which never enlarges.
	 */
	readonly enlarge?: boolean;
	/** The smallest side a picture may have: the largest of `sizes` by default (1 with none), so nothing is enlarged. */
	readonly minSide?: number;
	/** The most pixels a picture may claim: 25 000 000 by default. */
	readonly maxPixels?: number;
	/** The WebP quality of the resize, 1 to 100 (80 by default); a `TypeError` with `format: 'png'`. */
	readonly quality?: number;
	/** How many pictures are decoded at once, 1 to 64: 2 by default. */
	readonly concurrency?: number;
	/**
	 * The square to keep, instead of the centred one of the short side, in
	 * pixels of the picture as a person sees it (after EXIF rotation).
	 *
	 * - `'query'`: read from the upload's `?x=&y=&size=` (none of the three
	 *   means the centred default; a missing or non-numeric one is refused).
	 * - a function of the request: `{ x, y, size }`, or `undefined` for the
	 *   default. Parse and validate the request yourself there.
	 *
	 * A crop that is not three whole numbers of 0 or more, or does not fit
	 * the picture, is refused 400 `invalid_crop`. Not set (the default): the
	 * centred square.
	 */
	readonly crop?: 'query' | ((request: Request) => ImageCrop | undefined);
}

/** The whole picture, bounded: `fit: 'inside'` is the only fit. */
export type ImageFull = { fit: 'inside'; maxSide: number };

/** A square to keep: its top-left corner and its side, in pixels. */
export type ImageCrop = { x: number; y: number; size: number };

/** What `withImageRendition` gives: spread it into `defineMediaKind`. */
export interface ImageRendition {
	readonly sizes: readonly string[];
	readonly renditions: MediaRenditions;
}

/** The size name of the `full` rendition. */
const FULL = 'full';

const TYPES = { png: 'image/png', webp: 'image/webp' } as const;

function formatOf(format: unknown): 'png' | 'webp' {
	if (format === undefined) return 'png';
	if (format === 'png' || format === 'webp') return format;
	throw new TypeError(
		`withImageRendition(): format must be "png" or "webp", got ${JSON.stringify(format)}`,
	);
}

/** An `ImageError` as the refusal it answers; anything else as it is. */
function refusalOf(error: unknown, min: number): unknown {
	if (!(error instanceof image.ImageError)) return error;
	const { code, reason } = error;
	if (code === 'INVALID_CROP') {
		return new MediaRefusal('invalid_crop', {}, { cause: error });
	}
	// A type it cannot decode (a GIF, a HEIC on Linux) is not one it takes;
	// the routes add the kind's `accept` to the refusal.
	if (code === 'UNSUPPORTED_TYPE') {
		return new MediaRefusal('unsupported_type', {}, { cause: error });
	}
	return new MediaRefusal(
		'unprocessable',
		{ reason, ...(reason === 'dimensions' && { min }) },
		{ cause: error },
	);
}

/** The crop a request asks for, per the `crop` option. */
function cropOf(
	crop: ImageRenditionOptions['crop'],
	request: Request,
): ImageCrop | undefined {
	if (crop === undefined) return undefined;
	if (crop === 'query') {
		return image.cropFromQuery(new URL(request.url).searchParams);
	}
	return crop(request);
}

/**
 * Square renditions of each picture an image kind takes, made once the
 * upload is stored and before it answers: the picture is decoded by
 * `@softistx/image` (its first bytes checked, EXIF rotation applied, the
 * centred square of its short side kept, every piece of metadata stripped)
 * and resized to each of `sizes`, then stored as PNG (or WebP). A picture
 * that cannot be read, or is smaller than `minSide`, is refused 422
 * `unprocessable` (`min` in the answer for a picture too small) and nothing
 * stays stored. The original stays as uploaded, unless the kind says
 * `keepOriginal: false`. With `crop`, the square is the one the request asks
 * for (`invalid_crop`, 400, when it does not fit).
 *
 * ```ts
 * const logos = defineMediaKind({
 *   name: 'logos',
 *   accept: ['image/png', 'image/jpeg', 'image/webp'],
 *   maxBytes: 2 * 1024 * 1024,
 *   authorizeWrite: () => true,
 *   authorizeRead: () => true,
 *   ...withImageRendition({ sizes: [256, 64] }),
 * });
 * // GET /media/logos/<key>/64: a 64 px PNG square
 * ```
 */
export function withImageRendition(
	options: ImageRenditionOptions,
): ImageRendition {
	const format = formatOf(options.format);
	const { crop } = options;
	if (crop !== undefined && crop !== 'query' && typeof crop !== 'function') {
		throw new TypeError(
			`withImageRendition(): crop must be "query" or a function of the request, got ${JSON.stringify(crop)}`,
		);
	}
	if (format === 'png' && options.quality !== undefined) {
		throw new TypeError(
			'withImageRendition(): quality is the WebP quality; a png is not lossy, drop it or use format: "webp"',
		);
	}
	const { full } = options;
	const fit = options.fit ?? 'cover';
	if (fit !== 'cover' && fit !== 'inside') {
		throw new TypeError(
			`withImageRendition(): fit must be "cover" or "inside", got ${JSON.stringify(options.fit)}`,
		);
	}
	if (options.enlarge !== undefined && typeof options.enlarge !== 'boolean') {
		throw new TypeError(
			`withImageRendition(): enlarge must be a boolean, got ${JSON.stringify(options.enlarge)}`,
		);
	}
	if (fit === 'inside' && crop !== undefined) {
		throw new TypeError(
			'withImageRendition(): crop picks a square, which fit: "inside" does not make; drop one',
		);
	}
	// The squares `Bun.Image` resizes itself would enlarge a small picture;
	// these are rendered one by one at a size that never exceeds the picture.
	const fitted = fit === 'inside' || options.enlarge === false;
	if (full !== undefined) {
		if (
			full === null ||
			typeof full !== 'object' ||
			full.fit !== 'inside' ||
			!Number.isInteger(full.maxSide) ||
			full.maxSide < 1 ||
			full.maxSide > 8192
		) {
			throw new TypeError(
				`withImageRendition(): full must be { fit: "inside", maxSide } with maxSide a whole number from 1 to 8192, got ${JSON.stringify(full)}`,
			);
		}
	}
	const squares = options.sizes ?? [];
	if (options.sizes === undefined && full === undefined) {
		throw new TypeError(
			'withImageRendition(): give sizes (the square sides), full (the whole picture), or both',
		);
	}
	const quality = format === 'webp' ? (options.quality ?? 80) : undefined;
	const set =
		(squares.length === 0 && full !== undefined) || fitted
			? undefined
			: image.defineImageSet({
					// `@softistx/image` encodes PNG itself; `quality` is WebP's alone.
					...(format === 'png'
						? { format: 'png' as const }
						: { format: 'webp' as const, quality: quality ?? 80 }),
					sizes: squares,
					// The kind's `maxBytes` already bounded the upload.
					maxBytes: Number.MAX_SAFE_INTEGER,
					...(options.minSide !== undefined && { minSide: options.minSide }),
					...(options.maxPixels !== undefined && {
						maxPixels: options.maxPixels,
					}),
					...(options.concurrency !== undefined && {
						concurrency: options.concurrency,
					}),
				});
	const contentType = TYPES[format];
	// The smallest side `set` takes: what refuses a picture as too small.
	const min = options.minSide ?? (set === undefined ? 1 : Math.max(...squares));
	const limits = {
		maxBytes: Number.MAX_SAFE_INTEGER,
		...(options.maxPixels !== undefined && { maxPixels: options.maxPixels }),
	};
	const render = (
		bytes: Uint8Array,
		width: number,
		height: number,
		crop?: { x: number; y: number; width: number; height: number },
	): Promise<{
		bytes: Uint8Array;
		width: number;
		height: number;
		source: { width: number; height: number };
	}> =>
		image
			.renderImage(bytes, {
				width,
				height,
				...(crop !== undefined && { crop }),
				format,
				...(quality !== undefined && { quality }),
				...limits,
			})
			.catch((error: unknown) => {
				throw refusalOf(error, min);
			});
	const make = async ({
		bytes,
		request,
	}: {
		bytes: Uint8Array;
		request: Request;
	}) => {
		const made: MediaRendition[] = [];
		let source: { width: number; height: number } | undefined;
		if (set !== undefined) {
			const box = cropOf(crop, request);
			const done = await set
				.process(bytes, box === undefined ? undefined : { crop: box })
				.catch((error: unknown) => {
					throw refusalOf(error, min);
				});
			source = done.source;
			for (const variant of done.variants) {
				made.push({
					size: String(variant.size),
					contentType,
					bytes: variant.bytes,
					width: variant.width,
					height: variant.height,
				});
			}
		}
		if (fitted) {
			const probe = (await render(bytes, 1, 1)).source;
			source = probe;
			const short = Math.min(probe.width, probe.height);
			if (options.minSide !== undefined && short < options.minSide) {
				throw new MediaRefusal('unprocessable', {
					reason: 'dimensions',
					min: options.minSide,
				});
			}
			const box = cropOf(crop, request);
			// The side is this render's width and height: `renderImage` would
			// refuse a bad one as an option (422), not as the crop it is.
			if (box !== undefined && !(Number.isInteger(box.size) && box.size > 0)) {
				throw new MediaRefusal('invalid_crop');
			}
			for (const side of squares) {
				let one: Awaited<ReturnType<typeof render>>;
				if (fit === 'inside') {
					const scale = Math.min(1, side / Math.max(probe.width, probe.height));
					one = await render(
						bytes,
						Math.max(1, Math.round(probe.width * scale)),
						Math.max(1, Math.round(probe.height * scale)),
					);
				} else {
					// A square: the requested one or the centred one of the short
					// side, made at `side` or its own size when that is smaller.
					const square = box ?? {
						x: Math.floor((probe.width - short) / 2),
						y: Math.floor((probe.height - short) / 2),
						size: short,
					};
					const out = Math.min(side, square.size);
					one = await render(bytes, out, out, {
						x: square.x,
						y: square.y,
						width: square.size,
						height: square.size,
					});
				}
				made.push({
					size: String(side),
					contentType,
					bytes: one.bytes,
					width: one.width,
					height: one.height,
				});
			}
		}
		if (full !== undefined) {
			// The upright size, from the squares' decode or a 1 px probe.
			source ??= (await render(bytes, 1, 1)).source;
			const scale = Math.min(
				1,
				full.maxSide / Math.max(source.width, source.height),
			);
			const one = await render(
				bytes,
				Math.max(1, Math.round(source.width * scale)),
				Math.max(1, Math.round(source.height * scale)),
			);
			made.push({
				size: FULL,
				contentType,
				bytes: one.bytes,
				width: one.width,
				height: one.height,
			});
		}
		return made;
	};
	return {
		sizes: [
			...(fitted ? squares.map(String) : (set?.sizes.map(String) ?? [])),
			...(full === undefined ? [] : [FULL]),
		],
		renditions: {
			types: [contentType],
			make,
			...(options.keyExtension === true && { keyExtension: format }),
		},
	};
}
