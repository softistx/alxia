/** `withImageRendition`: the sizes of an image kind, made at upload. */

import type { ImageError } from '@softistx/image';
import { MediaRefusal } from '../refusal';
import type { MediaRendition, MediaRenditions } from '../rendition';
import { loadPeer } from './peer';

type ImageModule = typeof import('@softistx/image');

/** What `withImageRendition` takes. */
export interface ImageRenditionOptions {
	/**
	 * The square sides to make, in pixels: unique whole numbers, 1 to 4096.
	 * Each is a size named by its number: `sizes: [256, 64]` serves
	 * `/<key>/256` and `/<key>/64`.
	 */
	readonly sizes: readonly number[];
	/** What each size is stored as: `'png'` (default) or `'webp'`. */
	readonly format?: 'png' | 'webp';
	/** The smallest side a picture may have: the largest of `sizes` by default, so nothing is enlarged. */
	readonly minSide?: number;
	/** The most pixels a picture may claim: 25 000 000 by default. */
	readonly maxPixels?: number;
	/** The WebP quality of the resize, 1 to 100: 100 for `'png'`, 80 for `'webp'` by default. */
	readonly quality?: number;
	/** How many pictures are decoded at once, 1 to 64: 2 by default. */
	readonly concurrency?: number;
}

/** What `withImageRendition` gives: spread it into `defineMediaKind`. */
export interface ImageRendition {
	readonly sizes: readonly string[];
	readonly renditions: MediaRenditions;
}

const TYPES = { png: 'image/png', webp: 'image/webp' } as const;

function formatOf(format: unknown): 'png' | 'webp' {
	if (format === undefined) return 'png';
	if (format === 'png' || format === 'webp') return format;
	throw new TypeError(
		`withImageRendition(): format must be "png" or "webp", got ${JSON.stringify(format)}`,
	);
}

/** An `ImageError` as the refusal it answers; anything else as it is. */
function refusalOf(image: ImageModule, error: unknown): unknown {
	if (!(error instanceof image.ImageError)) return error;
	const { code, reason } = error as ImageError;
	// A type it cannot decode (a GIF, a HEIC on Linux) is not one it takes.
	if (code === 'UNSUPPORTED_TYPE') {
		return new MediaRefusal('unsupported_type', {}, { cause: error });
	}
	return new MediaRefusal('unprocessable', { reason }, { cause: error });
}

/**
 * Square renditions of each picture an image kind takes, made once the
 * upload is stored and before it answers: the picture is decoded by
 * `@softistx/image` (its first bytes checked, EXIF rotation applied, the
 * centred square of its short side kept, every piece of metadata stripped)
 * and resized to each of `sizes`, then stored as PNG (or WebP). A picture
 * that cannot be read, or is smaller than `minSide`, is refused 422
 * `unprocessable` and nothing stays stored. The original stays as uploaded.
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
	const image = loadPeer<ImageModule>('@softistx/image');
	const format = formatOf(options.format);
	const set = image.defineImageSet({
		sizes: options.sizes,
		// The kind's `maxBytes` already bounded the upload.
		maxBytes: Number.MAX_SAFE_INTEGER,
		quality: options.quality ?? (format === 'png' ? 100 : 80),
		...(options.minSide !== undefined && { minSide: options.minSide }),
		...(options.maxPixels !== undefined && { maxPixels: options.maxPixels }),
		...(options.concurrency !== undefined && {
			concurrency: options.concurrency,
		}),
	});
	const contentType = TYPES[format];
	const make = async ({ bytes }: { bytes: Uint8Array }) => {
		const { variants } = await set.process(bytes).catch((error: unknown) => {
			throw refusalOf(image, error);
		});
		return Promise.all(
			variants.map(
				async (variant): Promise<MediaRendition> => ({
					size: String(variant.size),
					contentType,
					bytes:
						format === 'webp'
							? variant.bytes
							: await new Bun.Image(variant.bytes).png().bytes(),
				}),
			),
		);
	};
	return {
		sizes: set.sizes.map(String),
		renditions: { types: [contentType], make },
	};
}
