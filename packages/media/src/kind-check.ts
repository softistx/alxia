/** The checks `defineMediaKind` shares: content types and renditions. */

import type { MediaRenditions } from './rendition';

/** The content type of a header, as the kinds list it: no parameters, lower case. */
export function essenceOf(type: string): string {
	return (type.split(';')[0] ?? '').trim().toLowerCase();
}

const TYPE = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/;

/** Whether `type` is an exact content type: no wildcard, no parameters, lower case. */
export const isExactType = (type: string) =>
	TYPE.test(essenceOf(type)) && essenceOf(type) === type;

/** The `accept` that takes every content type. */
export const ANY_TYPE = '*';

/** Whether a kind's `accept` takes every content type. */
export const acceptsAny = (accept: readonly string[]) =>
	accept.length === 1 && accept[0] === ANY_TYPE;

/** Whether `type` is a well-formed content type, whatever it is. */
export const isWellFormedType = (type: string) => TYPE.test(type);

export function checkRenditions(
	where: string,
	sizes: readonly string[],
	renditions: MediaRenditions | undefined,
): void {
	if (renditions === undefined) return;
	if (sizes.length === 0) {
		throw new TypeError(
			`${where}: renditions needs sizes, the names of what it makes`,
		);
	}
	if (renditions.types.length === 0) {
		throw new TypeError(`${where}: renditions lists no content type`);
	}
	const { keyExtension } = renditions;
	if (
		keyExtension !== undefined &&
		!(typeof keyExtension === 'string' && /^[a-z0-9]+$/.test(keyExtension))
	) {
		throw new TypeError(
			`${where}: renditions keyExtension must be lower-case letters and digits with no dot, got ${JSON.stringify(keyExtension)}`,
		);
	}
	for (const type of renditions.types) {
		if (!isExactType(type)) {
			throw new TypeError(
				`${where}: renditions type ${JSON.stringify(type)} is not an exact content type`,
			);
		}
	}
}
