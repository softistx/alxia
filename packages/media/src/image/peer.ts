/** The optional peer of `@alxia/media/image`, loaded when the subpath is used. */

import { createRequire } from 'node:module';

const load = createRequire(import.meta.url);

const notFound = (error: unknown) =>
	error instanceof Error &&
	'code' in error &&
	(error.code === 'MODULE_NOT_FOUND' || error.code === 'ERR_MODULE_NOT_FOUND');

/**
 * `specifier`, loaded at once: an app that uses the subpath without its peer
 * fails where it declares a kind, saying what to add, not at the first
 * upload. Importing `@alxia/media` alone never loads it.
 */
export function loadPeer<T>(specifier: string): T {
	try {
		return load(specifier) as T;
	} catch (error) {
		if (!notFound(error)) throw error;
		throw new Error(
			`@alxia/media/image needs ${specifier}, an optional peer that is not installed: bun add ${specifier}`,
			{ cause: error },
		);
	}
}
