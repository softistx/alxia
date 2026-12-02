import type { StatusOrderStore } from './types';

/** A `StatusOrderStore` in process: for a spec or a single instance. */
export function memoryStatusOrderStore(): StatusOrderStore {
	const last = new Map<string, number>();
	return {
		async lastAt(sub) {
			const at = last.get(sub);
			return at === undefined ? undefined : new Date(at);
		},
		async setAt(sub, at) {
			const kept = last.get(sub);
			if (kept === undefined || kept < at.getTime()) {
				last.set(sub, at.getTime());
			}
		},
	};
}
