const SCOPE_TOKEN = /^[\x21\x23-\x5B\x5D-\x7E]+$/;

/**
 * The scopes `clavixResource({ scope })` accepts, as a list: `[]` for none
 * (left out or `''`). A TypeError for an empty list or a scope with a space
 * or a quote.
 */
export function requiredScopes(
	scope: string | readonly string[] | undefined,
): readonly string[] {
	if (scope === undefined || scope === '') return [];
	const list = typeof scope === 'string' ? [scope] : scope;
	if (list.length === 0 || !list.every((s) => SCOPE_TOKEN.test(s))) {
		throw new TypeError(
			'clavixResource: scope is one token, or a non-empty list of them, without spaces or quotes',
		);
	}
	return list;
}

/** Whether `held` holds at least one of `required`; always `true` when none is required. */
export const holdsAny = (
	held: readonly string[],
	required: readonly string[],
): boolean => required.length === 0 || required.some((s) => held.includes(s));
