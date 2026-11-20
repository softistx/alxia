# @softistx/alxia-cache

> Moved from `@alxia/cache`: see the [migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md).

HTTP response caching for [alxia](https://www.npmjs.com/package/@softistx/alxia),
as a middleware, with no dependency: fresh responses served again, stale ones served while
they refresh, one route run for many concurrent misses, tags to empty it,
ETags and 304s. In memory, or in Redis with
[`@softistx/alxia-redis`](https://www.npmjs.com/package/@softistx/alxia-redis)'s
`redisCacheStore`.

```sh
bun add @softistx/alxia-cache @softistx/alxia
bun add -d typescript
```

## Usage

```ts
import { cache } from '@softistx/alxia-cache';
import { alxia, validate } from '@softistx/alxia';
import { z } from 'zod'; // any Standard Schema validates a body; zod is one

const Product = z.object({ id: z.string(), name: z.string() });
const catalogue = new Map<string, z.infer<typeof Product>>();

const products = cache({ ttl: 60, staleWhileRevalidate: 300, statuses: [200, 404], tags: () => ['products'] });

const app = alxia()
	.post('/products', validate({ body: Product }), async ({ body, reply }) => {
		catalogue.set(body.id, body);
		await products.invalidateTag('products');           // the next GET runs the route
		return reply(201, body);
	})
	.use(products)                                         // the GETs after it are cached
	.get('/products', ({ reply }) => reply(200, [...catalogue.values()]))
	.get('/products/:id', ({ params, cache, reply }) => {
		cache.tag(`product:${params.id}`);                // a tag of its own
		const product = catalogue.get(params.id);
		return product ? reply(200, product) : reply(404, { error: 'not_found' });
	});

app.listen({ port: 3000 });
```

## What it does

- **Fresh** (`ttl` seconds): answered from the store, `X-Cache: HIT`.
- **Stale** (`staleWhileRevalidate` seconds more): answered from the store at
  once, `X-Cache: STALE`, while one request refreshes it behind.
- **Missing**: the route runs once, however many requests wait for it, and
  its response is kept: `X-Cache: MISS`.
- **A weak `ETag`** from the body when the route set none: a client whose
  copy is current gets a 304.
- **Never kept**: a status outside `statuses` (`200`), a response that says
  `Cache-Control: private` or `no-store`, sets a cookie, or streams events —
  and one whose route called `cache.skip()`. Nor is it handed to a
  concurrent request: each runs the route itself.
- **Someone's own, unless it says otherwise** (RFC 9111 §3.5): the answer
  to a request carrying `Authorization` is kept only when it says
  `Cache-Control: public`, `s-maxage` or `must-revalidate`, or `vary` names
  `authorization`; one carrying `Cookie` also when the cache has a `key` of
  your own, which is your word that it tells users apart. A bearer API's
  `/me` behind `cache()` runs for every caller:

  ```ts
  cache({ ttl: 60 });                                  // Authorization or Cookie: not kept
  cache({ ttl: 60, vary: ['authorization'] });         // kept per token
  cache({ ttl: 60, key: ({ url, user }) => `${user.id}:${url.pathname}` }); // kept per user, for a cookie session
  ```
- **A store that cannot answer** costs the cache, not the response: the
  route runs, nothing is kept, and the outage's first error is logged.
- Only `GET` and `HEAD` — not `QUERY`, whose key would have to include its
  body; only the routes declared after the middleware. A request no route
  matches passes through it, never looked up nor kept, even with `404` in
  `statuses`: a 404 kept is a route's own.

## The key

The path and the query, by default. A response that differs by a header —
the language — lists it in `vary`, which keys by its value and says `Vary`:

```ts
cache({ ttl: 60, vary: ['accept-language', 'cookie'] });
cache({ ttl: 60, key: (ctx) => (ctx.request.headers.has('authorization') ? undefined : ctx.url.pathname) });
```

`key` returning `undefined` is not cached: a request with a session, say.
Whatever the key, `invalidate(path)` forgets every response kept for the
path and query as the request asked them:

```ts
await products.invalidate('/products');          // under each `vary` value, or a key of your own
await products.invalidate('/products?page=2');   // another path: the query is part of it
```

A `key` or `tags` that reads what an earlier middleware added names it as the
type argument; an app that does not give it before the cache cannot use it:

```ts
const perTenant = cache<{ user: { tenantId: string } }>({
	ttl: 60,
	key: ({ user, url }) => `${user.tenantId}:${url.pathname}${url.search}`,
	tags: ({ user }) => [`tenant:${user.tenantId}`],
});

const auth = alxia().derive(() => ({ user: { tenantId: 'acme' } })); // your session middleware

alxia().plugin(auth).use(perTenant);   // compiles: auth derives user
alxia().use(perTenant);             // a compile error: no `user` in this app's context
```

## Two stores

```ts
import { MemoryCacheStore } from '@softistx/alxia-cache';
import { redisCacheStore } from '@softistx/alxia-redis';

cache({ ttl: 60, store: new MemoryCacheStore({ maxEntries: 5_000, maxBytes: 128 * 1024 * 1024 }) });
cache({ ttl: 60, store: redisCacheStore(connection.client, { name: 'shop' }) });
```

The memory store keeps the most recently read responses of one process. The
Redis store, on `@softistx/redis`, shares them — and their invalidation —
across every process. A store of your own implements `CacheStore`: `get`,
`set`, `delete`, `deleteTag` — and remembers each response's `tags`, which
`invalidate` relies on too.

## Options

| option | default | |
| --- | --- | --- |
| `ttl` | required | seconds fresh |
| `staleWhileRevalidate` | 0 | seconds served stale while refreshed |
| `store` | `MemoryCacheStore` | |
| `key` | path and query | `(ctx) => string \| undefined`; `cache<{ user: User }>(…)` lets it read a `user` an earlier middleware adds |
| `vary` | none | request headers the response depends on |
| `statuses` | `[200]` | |
| `tags` | none | `(ctx) => string[]`, typed like `key` |
| `honorClientNoCache` | `false` | a client's `no-cache` skips the cache |
| `debugHeaders` | `true` | `X-Cache` and `Age` |

## API

| export | |
| --- | --- |
| `cache<Requires>(options)` | the middleware, with `invalidate(path)`, `invalidateTag(tag)` and `store`; routes after it read `cache.tag()` and `cache.skip()` |
| `CacheOptions<Requires>` | its options: `ttl`, `staleWhileRevalidate`, `store`, `key`, `vary`, `statuses`, `tags`, `honorClientNoCache`, `debugHeaders` |
| `defaultKey(path, vary, headers)` | the default key: the path and query, then each varying header's value |
| `pathTag(path)` | the tag every kept response carries for its path, `alxia:path:<path>`: what `invalidate(path)` deletes |
| `MemoryCacheStore` | the in-process store: least recently used |
| `MemoryCacheOptions` | its options: `maxEntries`, `maxBytes` |
| `CacheStore`, `CachedResponse` | a store's contract |
| `Cache`, `CacheControls`, `CacheMiddleware<Requires>` | the middleware's handles, what the routes behind it read, and the type `cache()` returns |

## Documentation

- [Guide](https://github.com/softistx/alxia/tree/develop/packages/cache/docs): a page per area — caching responses and its options, keys and `Vary`, invalidation by path and by tag, and stores, the memory one, Redis, or your own.
- [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/cache/docs/troubleshooting.md): an error message, or a cache that does not hit, and what to do about it.
- [Roadmap](https://github.com/softistx/alxia/blob/develop/packages/cache/docs/roadmap.md): what is coming, and what is not planned.
- [Recipes](https://github.com/softistx/alxia/blob/develop/docs/recipes/README.md): [Caching and rate limiting with Redis](https://github.com/softistx/alxia/blob/develop/docs/recipes/caching-and-rate-limiting.md).
