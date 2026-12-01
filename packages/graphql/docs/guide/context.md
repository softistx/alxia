# The typed context

This page covers what a resolver reads as its context — graxia's, the app's,
and what the `context` option adds — how to type a schema with it, and the
compile error when the schema reads what the app does not build.

```ts
import { alxia } from '@softistx/alxia';
import { graphql, type GraphQLContext } from '@softistx/alxia-graphql';
import { createSchema } from '@softistx/graxia';

const users = new Map([['1', { id: '1', name: 'Ada' }]]);

const base = alxia()
	.decorate({ users })
	.derive(({ request }) => ({ viewer: request.headers.get('x-user') }));

const schema = createSchema<GraphQLContext<typeof base>>()({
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
	CoreContext & ServerContext<ContextOf<App>> & GraphQLWsContext & UserContext;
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
error TS2339: Property 'viewer' does not exist on type '{ readonly '~error': "GraphQLContext needs the type of an app: GraphQLContext<typeof app>"; } & GraphQLWsContext'.
```

Give it the app's type, `typeof base` — not that of a function that builds
the app, nor of a schema
([Troubleshooting](../troubleshooting.md#property-viewer-does-not-exist-on-type--readonly-error-graphqlcontext-needs-the-type-of-an-app-graphqlcontexttypeof-app---graphqlwscontext)).

A resolver's context holds:

| From | Fields |
| --- | --- |
| graxia (`CoreContext`) | `signal`: the operation's `AbortSignal`, aborted when the client leaves, the stream ends or the server shuts down |
| the app's middlewares | everything `decorate` and `derive` added before the endpoint, and what middlewares such as `@softistx/alxia-jwt`'s `bearer` add (`user`) |
| the route (`BaseContext`) | `request`, `url`, `ip`, `server`, `route`, `pathParams`, `error`, and `set` |
| a WebSocket operation (`GraphQLWsContext`) | `connectionParams`, the client's, when the operation came over `ws` |
| the `context` option | what it returns, as `UserContext` ([below](#the-context-option)) |

What a route handler reads but a resolver does not: `params`, `query`,
`headers`, `cookies` and `body` are the route's, read through `request`;
`reply` and `redirect` answer a route, not a field. The request, params,
headers and cookies are not spread into the context any more. A resolver
that reads one is a compile error:

```text
error TS2339: Property 'query' does not exist on type 'CoreContext & ServerContext<…> & GraphQLWsContext & Empty'.
```

Read a header or a cookie from `request`:

```ts
const locale = (_: unknown, __: unknown, { request }: GraphQLContext<typeof base>) =>
	request.headers.get('accept-language') ?? 'en';
```

## Extending an operation's idle time

`/graphql` sits behind a `bodyLimit`, so `request` in a resolver's context is a
copy, and Bun's `server.timeout(request, seconds)` does nothing on a copy.
`timeout(seconds)` is the route's [`ctx.timeout`](../../../core/docs/guide/serving.md#the-server-ctxserver),
bound to the request Bun handed to the server: an operation that waits long on
a model server asks for the time it needs, without raising the server's
`idleTimeout` for every connection.

```ts
const transcribe = async (
	_: unknown,
	args: { audio: string },
	{ timeout }: GraphQLContext<typeof base>,
) => {
	timeout(150); // seconds of idle time for this request; 0 for none
	return await speechToText(args.audio);
};
```

It does nothing when no server took the request (`app.request` in a spec).

## Setting a header or a cookie

`set` is the route's: what a resolver sets on it is on the response, beside
graxia's own headers. A header a resolver sets is lost on a server-sent
events or multipart response, whose headers left before the resolver ran, and
`set` is ignored over a WebSocket.

```ts
const schema = createSchema<GraphQLContext<typeof base>>()({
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

graxia's types alone accept any schema. `graphql` also checks that the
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
on any app, but its resolvers see graxia's context only: reading `viewer`
there is `Property 'viewer' does not exist`. Type the schema to read the
app's context.

## With a token: `@softistx/alxia-jwt`

A guard is a middleware like any other, given to `use` before the endpoint. With `@softistx/alxia-jwt`'s `bearer`, the
endpoint requires a token and `user` is the token's claims, typed by the
schema you give it:

```ts
import { alxia } from '@softistx/alxia';
import { graphql, type GraphQLContext, type GraphQLContextInit } from '@softistx/alxia-graphql';
import { bearer, createJwt } from '@softistx/alxia-jwt';
import { createSchema } from '@softistx/graxia';
import { z } from 'zod';

const jwt = createJwt({ secret: Bun.env['JWT_SECRET']! });
const Claims = z.object({ sub: z.string(), role: z.enum(['admin', 'user']) });

const base = alxia().use(bearer({ jwt, schema: Claims })); // 401 without a valid token

const schema = createSchema<GraphQLContext<typeof base>>()({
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

The guard's `401` and its body are `@softistx/alxia-jwt`'s, described in its
[bearer guard guide](https://github.com/softistx/alxia/blob/develop/packages/jwt/docs/guide/bearer-guard.md).

## The `context` option

The `context` option adds to the context per request. Its argument is
graxia's `ContextInit`: the `request`, the `signal` and the `serverContext`,
which is what the app's middlewares built. What it returns is merged in
(graxia's `onContext` hook, which a plugin implements, does the same).
Give the type of what it returns to `GraphQLContext` as the second argument:

```ts
type Loaders = { loaders: { user: (id: string) => Promise<User | null> } };

const schema = createSchema<GraphQLContext<typeof base, Loaders>>()({
	typeDefs: /* GraphQL */ `type User { id: ID!, name: String! } type Query { user(id: ID!): User }`,
	resolvers: {
		Query: { user: (_, { id }: { id: string }, { loaders }) => loaders.user(id) },
	},
});

const app = base.plugin((app) =>
	graphql(app, {
		schema,
		// annotate the argument: see below
		context: ({ serverContext }: GraphQLContextInit<typeof base>) => ({
			loaders: { user: async (id: string) => serverContext.users.get(id) ?? null },
		}),
	}),
);
```

Without the `context` option, the same schema is refused: the error ends in
`missing loaders`.

**Annotate the argument when the function reads it** with `GraphQLContextInit<typeof base>` (the `ContextInit` of the app's `serverContext`, no `['~context']` to write). TypeScript infers
`UserContext` from what the function returns only when the function does
not depend on its parameter's contextual type. `({ serverContext }) => …`
unannotated leaves `UserContext` as `Empty`, and the schema is refused
with `missing loaders` although the function returns them. A function that
takes no argument, or annotates it, is inferred:

```ts
context: () => ({ loaders: createLoaders() }),                                  // inferred
context: ({ serverContext }: GraphQLContextInit<typeof base>) => ({ loaders: …(serverContext.users) }), // inferred
context: ({ serverContext }) => ({ loaders: …(serverContext.users) }),                                                          // `missing loaders`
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

const schema = createSchema<Context>()({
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

## One value per request

Not every shared value is a loader built in `context`. A loader for a
rarely used field, or any value that twenty resolvers of one response need
(the category of each item, the viewer's permissions), is better built on
first use. `oncePerRequest(request, key, load)` does that: the first call for
a request and a `key` runs `load`, every later call returns the same value.

```ts
import DataLoader from 'dataloader';
import { oncePerRequest } from '@softistx/alxia-graphql';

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
import { freshPerMutation } from '@softistx/alxia-graphql';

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

Given an array of maps (what `createSchema`'s `resolvers` accepts), it returns
an array: each map is wrapped on its own and graxia merges them afterwards.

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
  in `@softistx/alxia`'s guide: `decorate` and `derive`.
