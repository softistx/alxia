# The typed context

This page covers what a resolver reads as its context — Yoga's, the app's,
and what the `context` option adds — how to type a schema with it, and the
compile error when the schema reads what the app does not build.

```ts
import { alxia } from '@alxia/core';
import { graphql, type GraphQLContext } from '@alxia/graphql';
import { createSchema } from 'graphql-yoga';

const users = new Map([['1', { id: '1', name: 'Ada' }]]);

const base = alxia()
	.decorate({ users })
	.derive(({ request }) => ({ viewer: request.headers.get('x-user') }));

const schema = createSchema<GraphQLContext<typeof base>>({
	typeDefs: /* GraphQL */ `
		type User { id: ID!, name: String! }
		type Query { me: String, user(id: ID!): User }
	`,
	resolvers: {
		Query: {
			me: (_, __, { viewer }) => viewer,                         // string | null
			user: (_, { id }: { id: string }, { users }) => users.get(id) ?? null,
		},
	},
});

const app = base.plugin((app) => graphql(app, { schema }));
```

Declare the middlewares on a `base` app, type the schema with
`GraphQLContext<typeof base>`, then mount the endpoint on it. The schema
cannot be typed from `app` itself: `app` is built from the schema.

## `GraphQLContext`

```ts
type GraphQLContext<App, UserContext = Empty> =
	YogaInitialContext & ServerContext<ContextOf<App>> & UserContext;
	// when App is not an alxia app — a function returning one, a schema, a route:
	// { readonly '~error': 'GraphQLContext needs the type of an app: GraphQLContext<typeof app>' }

type ServerContext<Ctx> = Omit<
	BaseContext & Ctx,
	'params' | 'query' | 'headers' | 'cookies' | 'body' | 'reply' | 'redirect'
>;
```

Given anything but an app's type, the context holds only that message, so
the first resolver that reads a field is a compile error naming it:

```text
error TS2339: Property 'viewer' does not exist on type '{ readonly '~error': "GraphQLContext needs the type of an app: GraphQLContext<typeof app>"; } & YogaInitialContext'.
```

Give it the app's type, `typeof base` — not that of a function that builds
the app, nor of a schema
([Troubleshooting](../troubleshooting.md#property-viewer-does-not-exist-on-type--readonly-error-graphqlcontext-needs-the-type-of-an-app-graphqlcontexttypeof-app---yogainitialcontext)).

A resolver's context holds:

| From | Fields |
| --- | --- |
| Yoga (`YogaInitialContext`) | `request`, and `params`: the GraphQL request's `query`, `variables`, `operationName`, `extensions` |
| the app's middlewares | everything `decorate` and `derive` added before the endpoint, and what middlewares such as `@alxia/jwt`'s `bearer` add (`user`) |
| the route (`BaseContext`) | `url`, `ip`, `server`, `route`, `pathParams`, `error`, and `set` |
| the `context` option | what it returns, as `UserContext` ([below](#the-context-option)) |

What a route handler reads but a resolver does not: `query`, `headers`,
`cookies` and `body` are the GraphQL request's, read through `request` and
`params`; `reply` and `redirect` answer a route, not a field. `params` is
Yoga's, not the route's path parameters. A resolver that reads one is a
compile error:

```text
error TS2339: Property 'query' does not exist on type 'YogaInitialContext & ServerContext<…> & Empty'.
```

Read a header or a cookie from `request`:

```ts
const locale = (_: unknown, __: unknown, { request }: GraphQLContext<typeof base>) =>
	request.headers.get('accept-language') ?? 'en';
```

## Setting a header or a cookie

`set` is the route's: what a resolver sets on it is on the response, beside
Yoga's own headers.

```ts
const schema = createSchema<GraphQLContext<typeof base>>({
	typeDefs: /* GraphQL */ `type Query { ok: Boolean } type Mutation { login(name: String!): Boolean! }`,
	resolvers: {
		Mutation: {
			login: (_, { name }: { name: string }, { set }) => {
				set.cookies.set('session', name, { httpOnly: true, sameSite: 'lax' });
				set.headers.set('cache-control', 'no-store');
				return true;
			},
		},
	},
});
```

`set.cookies` is a `Bun.CookieMap`: each `set` or `delete` is a
`Set-Cookie` header. `set.headers` is a `Headers`.

## The compile check

Yoga's types alone accept any schema. `graphql` also checks that the
context the app builds holds what the schema's resolvers read. A schema
typed with a context the app does not build is refused, and the error names
the missing field:

```ts
const app = alxia().plugin((app) => graphql(app, { schema })); // no middleware derives `viewer` or `users`
```

```text
error TS2322: Type 'GraphQLSchemaWithContext<…>' is not assignable to type 'GraphQLSchema & { _context?: … } & ("the schema's resolvers read a context the app does not build: missing users" | "the schema's resolvers read a context the app does not build: missing viewer")'.
  …
    Type 'GraphQLSchemaWithContext<…>' is not assignable to type '"the schema's resolvers read a context the app does not build: missing viewer"'.
```

With `exactOptionalPropertyTypes` on, the code is `TS2375`; the message
ends the same way. The fix is to mount the endpoint on the
app the schema was typed from, after its middlewares:
[Troubleshooting](../troubleshooting.md#the-schemas-resolvers-read-a-context-the-app-does-not-build-missing-).

An untyped schema — `createSchema({ … })` with no type argument — passes
on any app, but its resolvers see Yoga's context only: reading `viewer`
there is `Property 'viewer' does not exist`. Type the schema to read the
app's context.

## With a token: `@alxia/jwt`

A guard is a middleware like any other, given to `use` before the endpoint. With `@alxia/jwt`'s `bearer`, the
endpoint requires a token and `user` is the token's claims, typed by the
schema you give it:

```ts
import { alxia } from '@alxia/core';
import { graphql, type GraphQLContext } from '@alxia/graphql';
import { bearer, createJwt } from '@alxia/jwt';
import { createSchema } from 'graphql-yoga';
import { z } from 'zod';

const jwt = createJwt({ secret: Bun.env['JWT_SECRET']! });
const Claims = z.object({ sub: z.string(), role: z.enum(['admin', 'user']) });

const base = alxia().use(bearer({ jwt, schema: Claims })); // 401 without a valid token

const schema = createSchema<GraphQLContext<typeof base>>({
	typeDefs: /* GraphQL */ `type Query { me: String!, isAdmin: Boolean! }`,
	resolvers: {
		Query: {
			me: (_, __, { user }) => user.sub,                  // user: { sub: string; role: 'admin' | 'user' }
			isAdmin: (_, __, { user }) => user.role === 'admin',
		},
	},
});

const app = base.plugin((app) => graphql(app, { schema }));
```

The guard's `401` and its body are `@alxia/jwt`'s, described in its
[bearer guard guide](https://github.com/softistx/alxia/blob/develop/packages/jwt/docs/guide/bearer-guard.md).

## The `context` option

Yoga's `context` option adds to the context per request. Its argument is
the context so far — Yoga's and the app's — and what it returns is merged
in. Give its type to `GraphQLContext` as the second argument:

```ts
type Loaders = { loaders: { user: (id: string) => Promise<User | null> } };

const schema = createSchema<GraphQLContext<typeof base, Loaders>>({
	typeDefs: /* GraphQL */ `type User { id: ID!, name: String! } type Query { user(id: ID!): User }`,
	resolvers: {
		Query: { user: (_, { id }: { id: string }, { loaders }) => loaders.user(id) },
	},
});

const app = base.plugin((app) =>
	graphql(app, {
		schema,
		// annotate the argument: see below
		context: ({ users }: GraphQLContext<typeof base>) => ({
			loaders: { user: async (id: string) => users.get(id) ?? null },
		}),
	}),
);
```

Without the `context` option, the same schema is refused: the error ends in
`missing loaders`.

**Annotate the argument when the function reads it.** TypeScript infers
`UserContext` from what the function returns only when the function does
not depend on its parameter's contextual type. `({ users }) => …`
unannotated leaves `UserContext` as `Empty`, and the schema is refused
with `missing loaders` although the function returns them. A function that
takes no argument, or annotates it, is inferred:

```ts
context: () => ({ loaders: createLoaders() }),                                  // inferred
context: ({ users }: GraphQLContext<typeof base>) => ({ loaders: …(users) }),   // inferred
context: ({ users }) => ({ loaders: …(users) }),                                // `missing loaders`
```

Prefer a `derive` on the app for what every route needs — the user, a
database handle — and the `context` option for what only resolvers do, such
as per-request data loaders.

## Batching with DataLoader (N+1)

A field that loads a record for each parent, `Note.author` over a list of
notes, runs a query per parent: 50 notes, 51 queries. A
[DataLoader](https://github.com/graphql/dataloader) collects the `load` calls
of one tick and calls your batch function once. Build the loaders in the
`context` option, so each request has its own, and type them through
`GraphQLContext`'s second argument, so every resolver reads `loaders` typed:

```sh
bun add dataloader
```

```ts
import DataLoader from 'dataloader';

// `findUsers` is your batch query: one result per id, in the order of the ids.

const createLoaders = () => ({
	user: new DataLoader(async (ids: readonly string[]) => findUsers(ids)), // one query for all ids
});
type Loaders = ReturnType<typeof createLoaders>;
type Context = GraphQLContext<typeof base, { loaders: Loaders }>;

const schema = createSchema<Context>({
	typeDefs: /* GraphQL */ `type User { id: ID!, name: String! } type Note { author: User! } type Query { notes: [Note!]! }`,
	resolvers: { Note: { author: (note: { authorId: string }, _, { loaders }) => loaders.user.load(note.authorId) } },
});

const app = base.plugin((app) =>
	graphql(app, { schema, context: () => ({ loaders: createLoaders() }) }),
);
```

**The loaders must be per request.** A DataLoader caches every key it loads.
Created once, at module level or with `decorate`, its cache outlives the
request: it keeps serving a record after an update, grows for the life of the
process, and a loader that reads with the viewer's permissions hands one
user's data to the next. Per request, the cache lives and dies with one
response, and the same user loaded twice in it is one lookup.

The [GraphQL recipe](https://github.com/softistx/alxia/blob/develop/docs/recipes/graphql-api.md)
builds this step by step, with a spec that counts the calls to the store: five notes, one batch.

## One query per page: `batchLoader`

When the related value is a list read from a store that can take many keys at
once, and a `DataLoader` dependency is more than you need, `batchLoader(request,
name, load, options?)` is the small version. Every key asked for in the same
tick is collected, de-duplicated, and loaded with one call:

```ts
import { batchLoader } from '@alxia/graphql';

const mediaLoader = (context: object) =>
	batchLoader(
		context,
		'media',
		async (contentIds: string[]) => {
			const rows = await db.media.findMany({ contentId: { $in: contentIds } });
			return Map.groupBy(rows, (row) => row.contentId);
		},
		{ fallback: () => [] },
	);

const resolvers = {
	Content: {
		media: (content: { id: string }, _args: unknown, context: object) =>
			mediaLoader(context)(content.id),
	},
};
```

Points to know:

- `load(keys)` gets the distinct keys, in first-asked order, and returns a
  `Map<K, V | Error>`. Keys are compared as `Map` keys, so use strings or
  numbers, not fresh objects.
- Each caller gets its own key's value. A key missing from the map resolves to
  `undefined`, typed `V | undefined`; with `{ fallback: () => [] }` it resolves
  to the fallback and the type is `V`.
- A key mapped to an `Error` rejects the callers of that key only (a GraphQL
  error on that field); the others resolve. A `load` that throws or rejects
  rejects every caller of that batch, and the next tick starts a new one.
- `loader.many(keys)` resolves to the values in the order asked, duplicates
  included.
- The loader is kept with `oncePerRequest`: `request` is the resolvers'
  context, `name` tells loaders apart, and the first `load` given for a name is
  the one kept. It is scoped to the request, so nothing leaks between
  requests, and it caches nothing between ticks: a field read after a
  mutation's write sees fresh data. If the same key must be read again within
  a request, use `DataLoader`, which caches.

## One value per request

Not every shared value is a loader built in `context`. A loader for a
rarely used field, or any value that twenty resolvers of one response need
(the category of each item, the viewer's permissions), is better built on
first use. `oncePerRequest(request, key, load)` does that: the first call for
a request and a `key` runs `load`, every later call returns the same value.

```ts
import DataLoader from 'dataloader';
import { oncePerRequest } from '@alxia/graphql';

const categoryLoader = (context: object) =>
	oncePerRequest(
		context,
		'categories',
		() => new DataLoader(async (ids: readonly string[]) => findCategories(ids)),
	);

const resolvers = {
	Item: {
		category: (item: { categoryId: string }, _args: unknown, context: object) =>
			categoryLoader(context).load(item.categoryId),
	},
};
```

Points to know:

- `request` is any object that lives for one request: pass the resolvers'
  context. The cache is a `WeakMap` keyed by it, so it is released when the
  context is, and two requests never share a value. Over WebSocket, `context`
  runs for each operation, so a value lasts one operation.
- The key names the value inside a request. Two different values under one key
  are one value: give each its own key.
- `load` may return a promise. Concurrent callers share that one promise. If it
  throws or rejects, nothing is kept and the next call loads again.
- A `DataLoader` per request and key needs nothing from the package:
  `dataloader` is not a dependency, and the type of the loader is the type
  `load` returns, so `.load(id)` is typed.

### A mutation's root fields

A mutation operation runs its root fields one after another in one request,
and one may change what a later one reads: `updateDepartment` then
`updateWard { department { name } }` must show the new name, but the
department read before the update is in the request's cache.
`clearRequestCache(request)` forgets everything `oncePerRequest` kept for that
request, and `freshPerMutation(resolvers)` calls it before every function of
`Mutation`:

```ts
import { freshPerMutation } from '@alxia/graphql';

const resolvers = freshPerMutation({
	Query: { /* one cache for the whole request */ },
	Mutation: {
		updateDepartment: async (_p, args, context) => { /* … */ },
		updateWard: async (_p, args, context) => { /* … */ },
	},
	Ward: {
		// shares the cache of the root field that returned the ward
		department: (ward, _args, context) => departmentLoader(context).load(ward.departmentId),
	},
});
```

- Each root mutation field starts with an empty cache; its sub-fields share
  it. A query has no wrapped field, so it keeps one cache.
- Only functions of `Mutation` are wrapped; other types and non-function
  entries are returned as they are, and the wrapped field's result is
  unchanged. The context must be an object (it always is).
- A call to `oncePerRequest` already in flight when the cache is cleared keeps
  its own value; only later calls load again.

## See also

- [Mounting the endpoint](endpoint.md): which middlewares run before it.
- [Middlewares](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/middleware.md),
  in `@alxia/core`'s guide: `decorate` and `derive`.
