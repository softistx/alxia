import { nameUnder, type RedisTarget } from './handle';

export interface RedisWebhookStoreOptions {
	/** Prepended to every key it writes: one name per app or deployment. Under a handle's prefix, when it is given one. */
	readonly name: string;
}

/** What `claim` answers: the shape of `@softistx/alxia-clavix`'s `DedupeClaim`, kept twice. */
export type RedisWebhookClaim =
	| { readonly status: 'new'; readonly token: string }
	| { readonly status: 'processing' }
	| { readonly status: 'done' };

/**
 * What `redisWebhookDedupeStore` makes: the shape of
 * `@softistx/alxia-clavix/webhooks`'s `DedupeStore`, kept twice (this package
 * does not depend on it) and checked by a type-level spec in clavix.
 */
export interface RedisWebhookDedupeStore {
	claim(id: string, leaseMs: number): Promise<RedisWebhookClaim>;
	complete(id: string, token: string, ttlMs: number): Promise<void>;
	release(id: string, token: string): Promise<void>;
}

/**
 * What `redisWebhookStatusOrderStore` makes: the shape of
 * `@softistx/alxia-clavix/webhooks`'s `StatusOrderStore`, kept twice.
 */
export interface RedisWebhookStatusOrderStore {
	lastAt(sub: string): Promise<Date | undefined>;
	setAt(sub: string, at: Date): Promise<void>;
}

const ms = (value: number) => String(Math.max(1, Math.ceil(value)));

// Finish a claim only while its token still owns the key (or nobody does).
const COMPLETE = `
local cur = redis.call('GET', KEYS[1])
if cur == false or cur == ARGV[1] then
  redis.call('SET', KEYS[1], 'done', 'PX', ARGV[2])
  return 1
end
return 0`;

// Free a claim only while its token still owns the key.
const RELEASE = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0`;

// Keep the later instant.
const LATER = `
local cur = redis.call('GET', KEYS[1])
if cur == false or tonumber(cur) < tonumber(ARGV[1]) then
  redis.call('SET', KEYS[1], ARGV[1], 'PX', ARGV[2])
  return 1
end
return 0`;

/**
 * The `dedupe` option of `@softistx/alxia-clavix/webhooks`, in Redis. A claim
 * is `SET key processing:<token> NX PX lease`, atomic across instances; the
 * token comes back to the owner, and completing or releasing is a Lua
 * compare on it, so a handler that outlived its lease cannot finish or free
 * the claim of the call that took over. A handled id is kept as `done` for
 * the ttl. Redis failures throw: the receiver answers 500 and Clavix retries.
 *
 * ```ts
 * clavixWebhooks({ …, dedupe: redisWebhookDedupeStore(redis.client, { name: 'clavix-webhooks' }) });
 * ```
 *
 * Structurally typed: this package does not depend on `@softistx/alxia-clavix`.
 */
export function redisWebhookDedupeStore(
	target: RedisTarget,
	options: RedisWebhookStoreOptions,
): RedisWebhookDedupeStore {
	const { client, name } = nameUnder(target, options.name);
	const keyOf = (id: string) => `${name}:${id}`;
	const owned = (token: string) => `processing:${token}`;
	return {
		async claim(id, leaseMs) {
			const key = keyOf(id);
			const token = crypto.randomUUID();
			// A key that expires between the SET and the GET is claimed again.
			for (let attempt = 0; attempt < 3; attempt += 1) {
				const set = await client.send('SET', [
					key,
					owned(token),
					'NX',
					'PX',
					ms(leaseMs),
				]);
				if (set === 'OK') return { status: 'new', token };
				const current = await client.send('GET', [key]);
				if (current === 'done') return { status: 'done' };
				if (current !== null) return { status: 'processing' };
			}
			return { status: 'processing' };
		},
		async complete(id, token, ttlMs) {
			await client.send('EVAL', [
				COMPLETE,
				'1',
				keyOf(id),
				owned(token),
				ms(ttlMs),
			]);
		},
		async release(id, token) {
			await client.send('EVAL', [RELEASE, '1', keyOf(id), owned(token)]);
		},
	};
}

export interface RedisWebhookStatusOrderStoreOptions
	extends RedisWebhookStoreOptions {
	/** How long the last instant of a user is kept, in milliseconds (default 30 days). */
	readonly ttlMs?: number;
}

/**
 * The `order` option of `@softistx/alxia-clavix/webhooks`, in Redis: the
 * instant of the last `user.disabled` or `user.enabled` applied to each user,
 * written only when it is later than the kept one (a Lua compare). The receiver
 * serialises the deliveries of one user through its dedupe store (a lease per
 * user), so a late delivery cannot undo a newer one on every instance that
 * shares that dedupe store (`redisWebhookDedupeStore`); with a per-process
 * dedupe store, order holds on one instance only.
 *
 * The receiver records a deleted user as `setAt(sub, new Date(8.64e15))`, the
 * latest instant a `Date` holds: the Lua compare then keeps it over any later
 * write, atomically, and every status event of that user is stale until the
 * key expires (`ttlMs`).
 */
export function redisWebhookStatusOrderStore(
	target: RedisTarget,
	options: RedisWebhookStatusOrderStoreOptions,
): RedisWebhookStatusOrderStore {
	const { client, name } = nameUnder(target, options.name);
	const ttl = options.ttlMs ?? 30 * 24 * 3600 * 1000;
	return {
		async lastAt(sub) {
			const value = await client.send('GET', [`${name}:${sub}`]);
			const at = typeof value === 'string' ? Number(value) : Number.NaN;
			return Number.isFinite(at) ? new Date(at) : undefined;
		},
		async setAt(sub, at) {
			await client.send('EVAL', [
				LATER,
				'1',
				`${name}:${sub}`,
				String(at.getTime()),
				ms(ttl),
			]);
		},
	};
}
