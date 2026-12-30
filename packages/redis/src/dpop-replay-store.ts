import { nameUnder, type RedisTarget } from './handle';

export interface RedisDpopReplayStoreOptions {
	/** Prepended to every key it writes: one name per app or deployment. Under a handle's prefix, when it is given one. */
	readonly name: string;
	/**
	 * How long `claim` waits for Redis, in milliseconds (default 1000). Past
	 * it, `claim` rejects, as it does when Redis is unreachable.
	 */
	readonly timeoutMs?: number;
}

const TIMEOUT_MS = 1000;

/** The longest delay a timer takes: past it, it would fire at once and refuse every proof. */
const MAX_TIMER_MS = 2_147_483_647;

/** `reply`, or a rejection once `ms` have passed; the timer is cleared either way. */
async function within<T>(reply: Promise<T>, ms: number): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<never>((_, reject) => {
		timer = setTimeout(
			() =>
				reject(
					new Error(
						`redisDpopReplayStore: Redis did not answer within ${ms}ms`,
					),
				),
			ms,
		);
	});
	try {
		return await Promise.race([reply, late]);
	} finally {
		clearTimeout(timer);
	}
}

/**
 * What `redisDpopReplayStore` makes: the shape of `@softistx/alxia-clavix`'s
 * `DpopReplayStore`, kept twice (this package does not depend on it) and
 * checked by a type-level spec in clavix. `claim` records `key` for `ttlMs`
 * and answers `true` the first time; it throws when Redis cannot answer, or has not
 * answered within `timeoutMs`.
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
	const timeoutMs = options.timeoutMs ?? TIMEOUT_MS;
	if (!(timeoutMs > 0 && timeoutMs <= MAX_TIMER_MS)) {
		throw new TypeError(
			`redisDpopReplayStore: timeoutMs is a number of milliseconds above 0, up to ${MAX_TIMER_MS}; got ${timeoutMs}`,
		);
	}
	return {
		async claim(key, ttlMs) {
			const reply = await within(
				client.send('SET', [
					`${name}:${key}`,
					'1',
					'NX',
					'PX',
					String(Math.max(1, Math.ceil(ttlMs))),
				]),
				timeoutMs,
			);
			return reply === 'OK';
		},
	};
}
