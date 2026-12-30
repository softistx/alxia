import type { LogFilter, LogFilterValue } from './event';

/** The most distinct values one list of a filter may hold. */
export const FILTER_VALUES_MAX = 100;

/** A filter's values: one as itself, several as a sorted list. */
export type NormalizedFilter = Partial<
	Record<keyof LogFilter, string | string[]>
>;

/** Refuses rather than drops what is no string: a filter never widens. */
function stringsOf(field: string, value: unknown): string[] {
	// `Array.from` turns holes into `undefined`, which `every` would skip.
	const items: unknown[] = Array.isArray(value) ? Array.from(value) : [];
	if (
		!Array.isArray(value) ||
		!items.every((item) => typeof item === 'string')
	) {
		throw new TypeError(`${field} takes a string or a list of strings`);
	}
	return items as string[];
}

function normalizeValue(
	field: string,
	value: LogFilterValue | null | undefined,
): string | string[] | undefined {
	if (value === undefined || value === null) return undefined;
	if (typeof value === 'string') return value;
	const distinct = [...new Set(stringsOf(field, value))].sort();
	if (distinct.length > FILTER_VALUES_MAX) {
		throw new RangeError(
			`${field} takes ${FILTER_VALUES_MAX} values at most, not ${distinct.length}`,
		);
	}
	return distinct.length > 1 ? distinct : distinct[0];
}

/**
 * The filter as both stores read it and bind their cursors to it: the same
 * choice, in any order, repeated or not, gives the same object. A list of one is
 * the value itself, so its cursor is the one a single value gives.
 */
export function normalizeFilter(filter: LogFilter): NormalizedFilter {
	const normalized: NormalizedFilter = {};
	for (const field of ['actor', 'action', 'tenantId'] as const) {
		const value = normalizeValue(field, filter[field]);
		if (value !== undefined) normalized[field] = value;
	}
	return normalized;
}
