import type { CostlessStore, FieldLimit } from './types';

interface Given {
	readonly limit?: number;
	readonly windowMs?: number;
}

/**
 * A `@alxia/rate-limit` store as a `FieldLimit`. The store counts one hit
 * per call, so a cost of N is N consumes, stopped at the first refusal: up
 * to `limit + 1` round trips for one selection count, which a Redis-backed
 * store feels. The units spent before a refusal stay spent. For a large
 * limit, give `fieldRateLimit` a limit that takes the cost in one call (a
 * `@softistx/redis` bound limit).
 *
 * `policy` may be left out for a store that declares its own (`store.policy`,
 * as `redisStore` of a wired limit does); numbers that differ from the
 * store's are an error here, as in `rateLimit`. `limit` and `windowMs` are
 * whole numbers of 1 or more.
 */
export function limitFromStore(
	store: CostlessStore,
	policy?: Given,
): FieldLimit {
	const own = store.policy;
	const resolved = {
		limit: policy?.limit ?? own?.limit ?? Number.NaN,
		windowMs: policy?.windowMs ?? own?.windowMs ?? Number.NaN,
	};
	for (const name of ['limit', 'windowMs'] as const) {
		const value = resolved[name];
		if (!Number.isSafeInteger(value) || value < 1) {
			throw new TypeError(
				`limitFromStore: ${name} must be a whole number of 1 or more, not ${String(policy?.[name] ?? own?.[name])}`,
			);
		}
		if (own !== undefined && value !== own[name]) {
			throw new TypeError(
				`limitFromStore: ${name} ${value} differs from the store's policy of ${own.limit} per ${own.windowMs}ms. Leave the policy out to use the store's, or give the same numbers.`,
			);
		}
	}
	return {
		async consume(key, cost) {
			for (let i = 0; i < cost; i++) {
				const decision = await store.consume(key, resolved);
				if (!decision.allowed) {
					return { allowed: false, retryAfter: decision.retryAfter };
				}
			}
			return { allowed: true, retryAfter: 0 };
		},
	};
}
