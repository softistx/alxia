/** The optional peer of `@alxia/media/image`, loaded when the subpath is imported. */

/** Whether `error` says `specifier` itself is missing, not one of its imports. */
const notFound = (error: unknown, specifier: string) =>
	error instanceof Error &&
	'code' in error &&
	(error.code === 'MODULE_NOT_FOUND' ||
		error.code === 'ERR_MODULE_NOT_FOUND') &&
	error.message.includes(specifier);

/**
 * What `load` gives, or, when the package it imports is not installed, an
 * error that says what to add. `load` must be `() => import('<literal>')`,
 * so a bundler follows it into the app's bundle.
 */
export async function importPeer<T>(
	specifier: string,
	load: () => Promise<T>,
): Promise<T> {
	try {
		return await load();
	} catch (error) {
		if (!notFound(error, specifier)) throw error;
		throw new Error(
			`@alxia/media/image needs ${specifier}, an optional peer that is not installed: bun add ${specifier}`,
			{ cause: error },
		);
	}
}

/**
 * `@softistx/image`, imported once with the subpath: an app that uses
 * `@alxia/media/image` without it fails at startup, not at the first upload.
 * Importing `@alxia/media` alone never loads it.
 */
export const image: typeof import('@softistx/image') = await importPeer(
	'@softistx/image',
	() => import('@softistx/image'),
);
