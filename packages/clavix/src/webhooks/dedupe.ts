import type { DedupeStore } from './types';

/**
 * A `DedupeStore` in process: for a spec, or a single instance in development
 * (lost at a restart, not shared). With several instances use
 * `redisWebhookDedupeStore` of `@softistx/alxia-redis`.
 */
export function memoryDedupeStore(now: () => number = Date.now): DedupeStore {
	const entries = new Map<
		string,
		{ until: number; done: boolean; token: string }
	>();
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
			if (entry !== undefined) {
				return { status: entry.done ? 'done' : 'processing' };
			}
			const token = crypto.randomUUID();
			entries.set(id, { until: now() + leaseMs, done: false, token });
			return { status: 'new', token };
		},
		async complete(id, token, ttlMs) {
			const entry = live(id);
			if (entry !== undefined && entry.token !== token) return;
			entries.set(id, { until: now() + ttlMs, done: true, token });
		},
		async release(id, token) {
			if (live(id)?.token === token) entries.delete(id);
		},
	};
}
