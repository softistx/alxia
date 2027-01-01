import { expect, test } from 'bun:test';
import type { DedupeStore, StatusOrderStore } from './types';

/**
 * Copies of the types of `redisWebhookDedupeStore` and
 * `redisWebhookStatusOrderStore` from `@softistx/alxia-redis`
 * (`redis/src/webhook-stores.ts`): the two packages do not depend on each
 * other, so the shapes are kept twice (docs/agents/duplication.md, "Kept twice"). One-way: a
 * change to clavix's side fails here, a change to redis's side does not until
 * these copies are updated by hand with it.
 */
interface RedisWebhookDedupeStore {
	claim(
		id: string,
		leaseMs: number,
	): Promise<
		| { readonly status: 'new'; readonly token: string }
		| { readonly status: 'processing' }
		| { readonly status: 'done' }
	>;
	complete(id: string, token: string, ttlMs: number): Promise<void>;
	release(id: string, token: string): Promise<void>;
}

interface RedisWebhookStatusOrderStore {
	lastAt(sub: string): Promise<Date | undefined>;
	setAt(sub: string, at: Date): Promise<void>;
}

test("redis's webhook stores are clavix's ports, and the other way round", () => {
	const dedupe: RedisWebhookDedupeStore = {
		claim: async () => ({ status: 'done' }),
		complete: async () => undefined,
		release: async () => undefined,
	};
	const asClavix: DedupeStore = dedupe;
	const back: RedisWebhookDedupeStore = asClavix;
	const order: RedisWebhookStatusOrderStore = {
		lastAt: async () => undefined,
		setAt: async () => undefined,
	};
	const orderAsClavix: StatusOrderStore = order;
	const orderBack: RedisWebhookStatusOrderStore = orderAsClavix;
	expect([back, orderBack]).toEqual([dedupe, order]);
});
