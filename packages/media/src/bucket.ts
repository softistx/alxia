/** What the routes need of a bucket, and how its failures become refusals. */

import { type BoundBucket, isBucketUnavailable, S3Error } from '@softistx/s3';
import type { MediaKind } from './kind';
import { isMediaRefusal, MediaRefusal } from './refusal';

/**
 * The bucket the files live in: an `@softistx/s3` store bound with a key
 * made of the `key` it is given. It stays private: nothing here signs a URL.
 *
 * ```ts
 * const bucket = bindBucket(
 *   defineBucket({ bucket: 'media', key: (p: { key: string }) => p.key }),
 *   options,
 * );
 * ```
 */
export type MediaBucket = Pick<
	BoundBucket<{ readonly key: string }>,
	'open' | 'put' | 'delete'
>;

/** A failure of the bucket, as the refusal it is; anything else comes back as it is. */
export function refusalOfFailure(
	error: unknown,
	kind: MediaKind<never>,
): MediaRefusal | undefined {
	if (isMediaRefusal(error)) return error;
	if (error instanceof S3Error) {
		switch (error.code) {
			case 'RANGE_NOT_SATISFIABLE':
				return new MediaRefusal(
					'range_not_satisfiable',
					error.objectSize === undefined ? {} : { size: error.objectSize },
					{ cause: error },
				);
			case 'TOO_LARGE':
				return new MediaRefusal(
					'too_large',
					{ limit: kind.maxBytes },
					{ cause: error },
				);
			case 'SIZE_MISMATCH':
				return new MediaRefusal('size_mismatch', {}, { cause: error });
			case 'SOURCE_FAILED':
				return new MediaRefusal('interrupted', {}, { cause: error });
		}
	}
	if (isBucketUnavailable(error)) {
		return new MediaRefusal('unavailable', {}, { cause: error });
	}
	return undefined;
}
