import type { DedupeStore } from './types';

/**
 * A `DedupeStore` in process: for a spec, or a single instance in development
 * (lost at a restart, not shared). In production use a shared store: the
 * three calls are `SET NX PX`, `SET PX` and `DEL` in Redis.
 */
export function memoryDedupeStore(now: () => number = Date.now): DedupeStore {
	const entries = new Map<string, { until: number; done: boolean }>();
	const live = (id: string) => {
		const entry = entries.get(id);
		if (entry !== undefined && entry.until <= now()) {
			entries.delete(id);
			return undefined;
		}
		return entry;
	};
	return {
		async claim(id, leaseMs) {
			const entry = live(id);
			if (entry !== undefined) return entry.done ? 'done' : 'processing';
			entries.set(id, { until: now() + leaseMs, done: false });
			return 'new';
		},
		async complete(id, ttlMs) {
			entries.set(id, { until: now() + ttlMs, done: true });
		},
		async release(id) {
			entries.delete(id);
		},
	};
}
