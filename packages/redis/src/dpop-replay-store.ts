import { nameUnder, type RedisTarget } from './handle';

export interface RedisDpopReplayStoreOptions {
	/** Prepended to every key it writes: one name per app or deployment. Under a handle's prefix, when it is given one. */
	readonly name: string;
}

/**
 * What `redisDpopReplayStore` makes: the shape of `@softistx/alxia-clavix`'s
 * `DpopReplayStore`, kept twice (this package does not depend on it) and
 * checked by a type-level spec in clavix. `claim` records `key` for `ttlMs`
 * and answers `true` the first time; it throws when Redis cannot answer.
 */
export interface RedisDpopReplayStore {
	claim(key: string, ttlMs: number): Promise<boolean>;
}

/**
 * The replay store of `@softistx/alxia-clavix`'s `dpop` option, in Redis: a proof's
 * `jti` is recorded with `SET … NX PX`, atomically, so a proof replayed on
 * any instance sharing the Redis is refused. Keys expire with the proof's
 * window; nothing else is kept.
 *
 * ```ts
 * clavix({ …, dpop: { origin: 'https://api.example.com', replay: redisDpopReplayStore(redis.client, { name: 'dpop' }) } });
 * ```
 *
 * Structurally typed: this package does not depend on `@softistx/alxia-clavix`.
 */
export function redisDpopReplayStore(
	target: RedisTarget,
	options: RedisDpopReplayStoreOptions,
): RedisDpopReplayStore {
	const { client, name } = nameUnder(target, options.name);
	return {
		async claim(key, ttlMs) {
			const reply = await client.send('SET', [
				`${name}:${key}`,
				'1',
				'NX',
				'PX',
				String(Math.max(1, Math.ceil(ttlMs))),
			]);
			return reply === 'OK';
		},
	};
}
