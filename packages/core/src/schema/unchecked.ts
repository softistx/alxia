/**
 * A schema that accepts any value, to declare a status in `responds` whose
 * body the app checks itself (a problem document, an event stream).
 */
import type { StandardSchemaV1 } from './standard-schema';

/**
 * Declares a status as allowed without checking its body:
 *
 * ```ts
 * responds({ 200: Item, 400: unchecked, 429: unchecked })
 * ```
 *
 * The status is declared, so `reply(400, body)` compiles with any body, and
 * the body is sent as it is.
 */
export const unchecked: StandardSchemaV1<unknown> = {
	'~standard': {
		version: 1,
		vendor: 'alxia',
		validate: (value) => ({ value }),
	},
};
