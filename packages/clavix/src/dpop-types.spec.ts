import { expect, test } from 'bun:test';
import type { DpopReplayStore } from './dpop';

/**
 * A copy of `RedisDpopReplayStore` from `@softistx/alxia-redis`
 * (`redis/src/dpop-replay-store.ts`): the two packages do not depend on each
 * other, so the shape is kept twice (AGENTS.md, "Kept twice"). If one side
 * changes, this file stops type-checking.
 */
interface RedisDpopReplayStore {
	claim(key: string, ttlMs: number): Promise<boolean>;
}

test("redis's replay store is a clavix replay store, and the other way round", () => {
	const fromRedis: RedisDpopReplayStore = { claim: async () => true };
	const asClavix: DpopReplayStore = fromRedis;
	const back: RedisDpopReplayStore = asClavix;
	expect(back).toBe(fromRedis);
});
