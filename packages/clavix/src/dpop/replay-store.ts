/**
 * Remembers the `jti` of the proofs already accepted, so that a proof is
 * used once. `claim` records `key` for `ttlMs` and answers `true` the first
 * time, `false` while it is still remembered. It must be atomic across the
 * processes that serve the API (Redis `SET NX PX`), and it may throw: a store
 * that cannot answer fails the request (a 500), it never lets a proof
 * through unchecked.
 */
export interface DpopReplayStore {
	claim(key: string, ttlMs: number): Promise<boolean>;
}

/**
 * A replay store in the memory of this process: **for tests and a single
 * instance only**. Two instances behind a load balancer each have their own
 * memory, so a proof replayed on the other one is accepted: use
 * `redisDpopReplayStore` from `@softistx/alxia-redis` there. It holds at
 * most `maxEntries` live proofs (10 000 by default) and throws past that,
 * rather than growing without bound or forgetting a proof. Once full, each
 * claim first sweeps the expired entries, which costs O(`maxEntries`).
 */
export function memoryDpopReplayStore(
	options: { readonly maxEntries?: number } = {},
): DpopReplayStore {
	const max = options.maxEntries ?? 10_000;
	const seen = new Map<string, number>();
	return {
		async claim(key, ttlMs) {
			const now = Date.now();
			const until = seen.get(key);
			if (until !== undefined && until > now) return false;
			if (seen.size >= max) {
				for (const [stored, expiry] of seen) {
					if (expiry <= now) seen.delete(stored);
				}
				if (seen.size >= max) {
					throw new Error('memoryDpopReplayStore: full (use a shared store)');
				}
			}
			seen.set(key, now + ttlMs);
			return true;
		},
	};
}
