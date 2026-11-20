// An app on Redis, behind exported functions whose return types are
// inferred: a declaration build must be able to name each one through
// `@softistx/alxia-redis`, `@softistx/alxia`, `@softistx/redis` and `zod` alone (TS2883
// otherwise).

import { alxia } from '@softistx/alxia';
import { cache } from '@softistx/alxia-cache';
import { rateLimit } from '@softistx/alxia-rate-limit';
import {
	type AnyCache,
	idempotency,
	idempotencyResult,
	redis,
	redisCacheStore,
	redisCheck,
	redisStore,
} from '@softistx/alxia-redis';
import {
	defineCache,
	defineIdempotency,
	defineRateLimit,
	defineRedis,
	openRedis,
} from '@softistx/redis';
import { z } from 'zod';

// Bun's `RedisClient`, named through the plugin: the fixtures compile
// without Bun's types, as a consumer's declaration build may.
declare const client: Extract<
	Parameters<typeof redisStore>[0],
	{ send: unknown }
>;

const users = defineCache({
	name: 'user',
	key: (id: string) => id,
	ttl: 300,
	schema: z.object({ id: z.string(), name: z.string() }),
});

export function withRedis() {
	return alxia()
		.plugin(redis(client, { caches: { users } }))
		.get('/users/:id', async ({ caches, lock, pathParams, reply }) => {
			const id = pathParams['id'] ?? '';
			const user = await lock(id, () =>
				caches.users.remember(id, async () => ({ id, name: 'Ada' })),
			);
			return reply(200, user);
		});
}

export function bare() {
	return alxia()
		.plugin(redis(client))
		.get('/', async ({ redis: connection, reply }) =>
			reply(200, await connection.get('k')),
		);
}

export function idempotent() {
	return alxia()
		.use(idempotency(client, { name: 'orders', required: true }))
		.post('/orders', ({ reply }) => reply(201, { id: 'o1' }));
}

export function stores() {
	return alxia()
		.use(
			rateLimit({
				limit: 100,
				windowMs: 60_000,
				store: redisStore(client, { name: 'api' }),
			}),
		)
		.use(cache({ ttl: 60, store: redisCacheStore(client, { name: 'shop' }) }))
		.get('/', ({ reply }) => reply(200, 'ok'));
}

// Generic over the caches, under the constraint `redis()` itself takes.
export function withCaches<const Caches extends Record<string, AnyCache>>(
	caches: Caches,
) {
	return alxia()
		.plugin(redis(client, { caches }))
		.get('/', ({ caches: bound, reply }) => reply(200, Object.keys(bound)));
}

export function guard() {
	return idempotency(client, { name: 'refunds', wait: 1_000 });
}

// An `@softistx/redis` handle: the caches typed from its scopes.
export const openShop = () =>
	openRedis(
		defineRedis({
			uri: 'redis://localhost',
			prefix: 'shop',
			caches: { users },
		}),
	);

export async function withHandle() {
	const handle = await openShop();
	return alxia()
		.plugin(redis(handle))
		.get('/users/:id', async ({ caches, lock, pathParams, prefix, reply }) => {
			const id = pathParams['id'] ?? '';
			const user = await lock(id, () =>
				caches.users.remember(id, async () => ({ id, name: 'Ada' })),
			);
			return reply(200, { user, prefix });
		});
}

export async function handleEverywhere() {
	const handle = await openShop();
	return alxia()
		.use(idempotency(handle, { name: 'orders' }))
		.use(cache({ ttl: 60, store: redisCacheStore(handle, { name: 'pages' }) }))
		.use(
			rateLimit({
				limit: 10,
				windowMs: 1_000,
				store: redisStore(handle, { name: 'api' }),
			}),
		)
		.get('/', ({ reply }) => reply(200, 'ok'));
}

// Rate limits and idempotency wired by `defineRedis`, given to the stores.
const api = defineRateLimit({
	name: 'api',
	key: (ip: string) => ip,
	limit: 10,
	per: 1_000,
});
const orders = defineIdempotency({
	name: 'orders',
	key: (id: string) => id,
	ttl: 600,
	schema: idempotencyResult,
});

export async function wired() {
	const handle = await openRedis(
		defineRedis({
			uri: 'redis://localhost',
			prefix: 'shop',
			limits: { api },
			idempotency: { orders },
		}),
	);
	return alxia()
		.use(idempotency(handle.idempotency.orders, { required: true }))
		.use(rateLimit({ store: redisStore(handle.limits.api) }))
		.post('/orders', ({ reply }) => reply(201, { id: 'o1' }));
}

export const check = async () => redisCheck(await openShop());
