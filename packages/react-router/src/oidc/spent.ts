import type { OidcError } from './errors';

/**
 * The errors raised for an `invalid_grant` answer of the token endpoint, the
 * one failure worth remembering: `OidcError` carries no field for it.
 */
export const invalidGrants = new WeakSet<OidcError>();

/** How many entries one memory holds before the oldest goes. */
const LIMIT = 10_000;

/**
 * What one client instance remembers about spent tokens: bounded, and each
 * entry gone after `ttlMs`. No timer: an old entry is dropped when read, or
 * when it is the oldest and room is needed.
 */
export type SpentMemory<Value> = {
	get: (key: string) => Value | undefined;
	set: (key: string, value: Value) => void;
};

export function spentMemory<Value>({
	now,
	ttlMs,
	max = LIMIT,
}: {
	now: () => number;
	ttlMs: number;
	max?: number;
}): SpentMemory<Value> {
	const entries = new Map<string, { value: Value; until: number }>();
	return {
		get(key) {
			const entry = entries.get(key);
			if (!entry || now() < entry.until) return entry?.value;
			entries.delete(key);
			return undefined;
		},
		set(key, value) {
			// Deleted first, so that the map's order stays the order of writing.
			entries.delete(key);
			entries.set(key, { value, until: now() + ttlMs });
			if (entries.size > max) {
				entries.delete(entries.keys().next().value as string);
			}
		},
	};
}
