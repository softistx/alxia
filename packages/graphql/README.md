# @softistx/alxia-graphql

> Moved from `@alxia/graphql`: see the [migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md).

GraphQL for [alxia](https://www.npmjs.com/package/@softistx/alxia), served by
[`@softistx/graxia`](https://www.npmjs.com/package/@softistx/graxia). The endpoint is a
route like any other: behind the app's middlewares, guarded by its guards, its
resolvers reading the context those middlewares built — typed, and checked.
Graxia's plugin system is yours whole: `plugins` takes its hooks, and
`@softistx/graxia-envelop` (install it yourself) adapts an Envelop plugin.

```sh
bun add @softistx/alxia-graphql @softistx/graxia @softistx/graxia-graphiql graphql @softistx/alxia
bun add -d typescript
bun add @softistx/graxia-envelop @envelop/depth-limit # install yourself to use Envelop plugins
```

`@softistx/graxia` (`^0.18.0 || ^0.19.0 || ^0.20.0`), `@softistx/graxia-graphiql` (`^0.4.0 || ^0.5.0`) and `graphql` (17.1 or later) are peers:
the package declares no dependency. `@softistx/graxia-graphiql` serves the IDE and is
required. CSRF protection is graxia's default (on): a `GET` needs one of the
`x-graphql-csrf`, `graphql-require-preflight`, `apollo-require-preflight` or
`x-apollo-operation-name` headers.

`@softistx/graxia-graphiql` peers on exactly one core minor, so install the one that matches:

| `@softistx/graxia` | `@softistx/graxia-graphiql` |
| --- | --- |
| 0.18, 0.19 | 0.4 |
| 0.20 | 0.5 |

Before the move to the `@softistx` scope, the packages were `@graxia/core` and `@graxia/graphiql`:
core 0.10 to 0.14 paired with graphiql 0.2.4 to 0.2.8 (one graphiql patch per core minor).

## Usage

```ts
import { alxia } from '@softistx/alxia';
import { graphql, type GraphQLContext } from '@softistx/alxia-graphql';
import { bearer } from '@softistx/alxia-jwt';
import { createSchema } from '@softistx/graxia';

const base = alxia()
	.decorate({ db })
	.use(bearer({ jwt, schema: Claims }));        // every route after it needs a token

const schema = createSchema<GraphQLContext<typeof base>>()({
	typeDefs: /* GraphQL */ `type Query { me: String! }`,
	resolvers: {
		Query: { me: (_, __, { user, db }) => db.name(user.sub) }, // user and db typed
	},
});

const app = base.plugin((app) => graphql(app, { schema }));   // POST and GET /graphql
app.listen(3000);
```

`graphql(app, options)` adds `GET` and `POST` routes at `path` —
`/graphql` by default, under the app's prefix — and returns the app. Given
to `app.plugin` as a function, it stays in the chain and sees the app's type.

## The context

A resolver's context is graxia's (`request`, `params`), the app's — every
`decorate`, every `derive`, every middleware's: `user`, `db`, `log`,
`requestId` — and `set`, through which it sets a header or a cookie:

```ts
login: async (_, { name }, { set }) => {
	set.cookies.set('session', await sign(name), { httpOnly: true });
	return true;
},
```

`GraphQLContext<typeof app>` is that type. A schema whose resolvers read
what the app does not build is a compile error:

```
the schema's resolvers read a context the app does not build: missing user
```

## Batching (N+1)

A field that loads a record per parent — `Note.author` over 50 notes — is
51 queries. Build [DataLoaders](https://github.com/graphql/dataloader) in
the `context` option and type them through `GraphQLContext`'s second
argument. (The `batching` option, below, is another thing: several
operations in one HTTP request.)

```sh
bun add dataloader
```

```ts
import DataLoader from 'dataloader';

const createLoaders = () => ({
	user: new DataLoader(async (ids: readonly string[]) => findUsers(ids)), // one query for all ids
});
type Loaders = ReturnType<typeof createLoaders>;

const schema = createSchema<GraphQLContext<typeof base, { loaders: Loaders }>>()({
	typeDefs,
	resolvers: { Note: { author: (note: { authorId: string }, _, { loaders }) => loaders.user.load(note.authorId) } },
});

const app = base.plugin((app) => graphql(app, { schema, context: () => ({ loaders: createLoaders() }) }));
```

Per request, never once for the process: a DataLoader caches what it
loads, so a shared one would serve stale records and hand one user's data
to the next. Over WebSocket, `context` runs for each operation. See
[Batching with DataLoader](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/context.md#batching-with-dataloader-n1).

## One value per request

A field that resolves the same value for many parents (the category of
twenty items) should load it once. `oncePerRequest(context, key, load)`
runs `load` the first time a request asks for `key` and returns that value
to every later call of the same request. The cache is released with the
context object, and a `load` that throws or rejects is not kept.

```ts
import DataLoader from 'dataloader';
import { oncePerRequest } from '@softistx/alxia-graphql';

const categories = (context: object) =>
	oncePerRequest(context, 'categories', () => new DataLoader(loadCategories)); // one DataLoader per request and key

const category = (item: { categoryId: string }, _args: unknown, context: object) =>
	categories(context).load(item.categoryId);
```

A mutation runs its root fields one after another, and one may change what a
later one reads. Wrap the resolvers with `freshPerMutation` so each root
mutation field starts with an empty cache (its sub-fields share it); a query
keeps one cache:

```ts
import { freshPerMutation } from '@softistx/alxia-graphql';

const resolvers = freshPerMutation({ Query, Mutation, Ward });
```

It takes no dependency: `dataloader` stays yours. See
[One value per request](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/context.md#one-value-per-request).

## Graxia's plugins

Every `createGraxia` option passes through, but the endpoint path, which `path`
sets, and the IDE, which `ide` decides:

```ts
import { useDepthLimit } from '@envelop/depth-limit';
import { fromEnvelop } from '@softistx/graxia-envelop';

graphql(app, {
	schema,
	plugins: [fromEnvelop(useDepthLimit({ maxDepth: 8 }))],
	maskedErrors: true,            // the default: an error's message never leaks
	ide: Bun.env.NODE_ENV === 'development' && 'apollo-sandbox', // at runtime, never process.env: bun build inlines it
	batching: true,
});
```

- **Subscriptions** are served over server-sent events:
  `async *subscribe` in a resolver, `Accept: text/event-stream` on the
  request; over WebSocket too with [`ws: true`](#websocket). `@softistx/alxia-compress` leaves an event stream alone by default.
- **An IDE** answers a `GET` from a browser at the endpoint, with a
  `Content-Security-Policy` that lets it load — its pinned files on unpkg
  alone, framed by no one — which `@softistx/alxia-secure-headers` keeps. By
  default, GraphiQL in the serving app's dev alone (`NODE_ENV=development`,
  or `alxia({ dev: true })`), none otherwise; `ide` chooses one everywhere:

  ```ts
  graphql(app, { schema }); // GraphiQL in dev, nothing deployed
  graphql(app, { schema, ide: 'apollo-sandbox', sandbox: { initialDocument: '{ me }' } });
  ```

  | `ide` | |
  | --- | --- |
  | none (default) | GraphiQL in dev (`isDev`), nothing otherwise |
  | `'graphiql'` | GraphiQL (`@softistx/graxia-graphiql`), everywhere; `graphiql` takes its options |
  | `'apollo-sandbox'` | [Apollo Sandbox](https://www.apollographql.com/docs/graphos/platform/sandbox), embedded, pointed at the address the page was opened at, prefix included — `https` behind a proxy that terminates TLS ([IDE guide](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/ide.md#apollo-sandbox)). `sandbox` takes `title`, `initialDocument`, `initialHeaders`, `includeCookies` |
  | `false` | none |
- **CORS** is `@softistx/alxia-cors`'s for the whole app; `cors` is not an option of
  `graphql()`.

## Which operation ran

Every call is a `POST /graphql`; `graphql()` tells the observers around it
which operation it executes. Behind `use(logger())` the request's line
carries `operationName` and `operationType`, and behind
`use(telemetry({ … }))` its span is named `query GetNotes`, with
OpenTelemetry's `graphql.operation.name` and `graphql.operation.type`. A
batched body is one line and one span, `batch`, with every name. graxia's
own operation span is off by default (`telemetry: { operationSpans: false }`), so an operation is one span, with graxia's parse, validate and execute spans under it; see
[graxia's own spans](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/endpoint.md#graxias-own-spans).

```ts
const app = alxia()
	.use(logger())
	.use(telemetry({ service: 'notes' }))
	.plugin((app) => graphql(app, { schema }));
```

A request
refused before it executes names none. Over `ws: true`, each operation on
the socket is a line and a span of its own, from its `subscribe` message
to its end, marked when answered with errors.
See [the endpoint guide](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/endpoint.md#the-operation-in-the-log-and-the-trace)
and [the WebSocket guide](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/websockets.md#logging-and-tracing).

## WebSocket

`ws: true` serves the endpoint over WebSocket too, with the
`graphql-transport-ws` protocol, spoken by graxia itself (no extra
install), the default of Apollo Client's `GraphQLWsLink` and urql's
`subscriptionExchange`. Server-sent events stay served at the same path.

```ts
const app = base.plugin((app) => graphql(app, { schema, ws: true })); // ws://…/graphql too
```

```ts
import { createClient } from 'graphql-ws';

const client = createClient({ url: 'wss://api.example.com/graphql', connectionParams: { device: 'web' } });
```

The upgrade runs the app's middlewares — a guard's `401` refuses the
socket, what they add is in the context, beside the `connectionParams`
the client sent and a `socket` handle a plugin closes the connection with — each operation runs through
graxia's plugins, and a shutdown closes the sockets with `1001`, completing
their subscriptions. `ws: { path, keepAlive }` moves the socket or spaces
its pings. See [the WebSocket guide](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/websockets.md),
Apollo Client's and urql's setup included.

## Bound a subscription

```ts
import { boundedStream } from '@softistx/alxia-graphql';

// Your pub/sub reader and your session check.
declare function subscribeToTopic(topicId: string): AsyncIterable<unknown>;

const subscribe = (
	_: unknown,
	args: { topicId: string },
	ctx: { assertSession(): Promise<void> },
) =>
	boundedStream(subscribeToTopic(args.topicId), {
		idleMs: 90_000,
		totalMs: 10 * 60_000,
		checkEveryMs: 30_000,
		check: () => ctx.assertSession(),
	});
```

The stream ends cleanly when idle or old, throws when `check` throws, and
releases the source as soon as the client leaves. See
[the plugins and options guide](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/plugins.md#bound-a-subscription).

## Limits

Four limits bound what a request costs before any resolver runs. A document
may hold at most **15 000 tokens** (`limits.tokens`, or the deprecated `maxTokens`; `false` for no cap): a longer
one is refused by the parser as `GRAPHQL_PARSE_FAILED`, 400 under
`application/graphql-response+json`, and never reaches the schema. It may
nest at most **1 000 levels** of `{`, `(` and `[` (`limits.nesting`, or the deprecated
`maxNesting`; `false` for no limit): graphql-js parses by recursion and overflows the stack a few
thousand levels down, so a deeper document is refused the same way before the
parser recurses into it, never a 500. It counts `{`, `(` and `[` together,
arguments and lists included, so it is not a selection-depth rule; use a
validation rule for that. The
documents graxia parses are kept in a cache (`caches.parse`, or the
deprecated `parseCache`; `caches: false` for none). A `POST` body may hold **1 MiB** (`bodyLimit`, graxia's `limits.bodyBytes`) unless the
app declared its own `bodyLimit()` before `graphql()`, which graxia then
enforces; a body past it is a `413` with `extensions.code: 'BODY_TOO_LARGE'`,
declared by `Content-Length` or counted as it arrives. Every refusal graxia
builds before execution has a stable code (`UNSUPPORTED_MEDIA_TYPE` 415,
`BODY_NOT_JSON` 400, `PARAMS_INVALID` 400, `NOT_ACCEPTABLE` 406…): match
`errors[0].extensions.code`, never the message
([the table](https://github.com/softistx/graxia/blob/develop/packages/core/docs/guide/http.md#refusal-codes);
`GraxiaErrorCode` is re-exported as a type). Under `Accept: application/json` (the default) a 400 refusal is a `200`; `413`, `415`, `404`, `405` and `406` never change. `bodyLimit` bounds a `POST`
alone: a WebSocket `subscribe` message is bounded by Bun's `maxPayloadLength`
(16 MiB by default):

```ts
graphql(app, {
	schema,
	limits: { tokens: 20_000, nesting: 2_000 }, // false: no cap
	caches: { parse: { max: 512, ttlMs: 30 * 60_000 } }, // false: no cache
	bodyLimit: 5 * 1024 * 1024, // 1 MiB by default; a multipart upload needs more
});
```

A refused document is a 200 with `errors` under `application/json` (400 under
`application/graphql-response+json`). A bad option value throws a `TypeError`
where `graphql()` is declared.

A client query is a few thousand tokens; the introspection query is 163. See
[Cap what a request costs](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/production.md#cap-what-a-request-costs).

## Count a field, not a request

A limit on HTTP requests counts one request however many times it selects
`signIn` under aliases (`a: signIn(...) b: signIn(...) …`). `fieldRateLimit`
is a graxia plugin that walks the operation about to run, aliases, inline
fragments and fragment spreads expanded, and consumes the number of
selections of each chosen field on a limit keyed by the client. Past the
limit nothing executes: a 429 `RATE_LIMITED` (the `code` option names it
otherwise, `TOO_MANY_ATTEMPTS` say) with `extensions.retryAfter` (seconds) and
a `Retry-After` header. List it first in `plugins`.

```ts
import { alxia } from '@softistx/alxia';
import { MemoryStore } from '@softistx/alxia-rate-limit';
import { fieldRateLimit, graphql, limitFromStore } from '@softistx/alxia-graphql';
import { schema } from './schema';

const store = new MemoryStore();

graphql(alxia(), {
	schema,
	plugins: [
		fieldRateLimit({
			// Optional: who is counted. The client's address by default, and
			// ipv6Prefix: 64 counts an IPv6 client by its network.
			// key: ({ ip }) => ip,
			fields: {
				signIn: { limit: limitFromStore(store, { limit: 5, windowMs: 60_000 }), single: true },
			},
		}),
	],
});
```

A limit is anything with `consume(key, cost)` answering `{ allowed,
retryAfter }` (milliseconds): `limitFromStore` makes one of an
`@softistx/alxia-rate-limit` store, one store call per unit of cost (up to `limit + 1`
round trips), and a `@softistx/redis` bound limit, which takes the cost in
one call and suits a large limit, fits as
`{ consume: async (key, cost) => limit.consume({ ip: key }, cost) }` (`limit`
is the entry of your wired Redis handle). Units spent before a refusal stay
spent, and so do the fields charged before a refused one. `single: true`
refuses the field written more than once in the document (400
`FIELD_SELECTED_ONCE`), counting a selection written the same way twice as
one. Counting is per selection in the document: a list parent costs 1,
`@skip` and `@include` are not evaluated, and a field matches by name on any
type. Under `batching` a refused element is an error in a 200 array, with no
`Retry-After`. See
[Count a field, not a request](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/production.md#count-a-field-not-a-request).

## Errors, health and shutdown

A GraphQL error stays GraphQL's — an entry of `errors[]`, inside a 200 —
while `@softistx/alxia`'s `alxia({ errors: 'problem' })` makes the HTTP layer
around the endpoint answer RFC 9457 problems: a guard's 401, a 413, a
500. `health()` mounts beside it, and on `SIGTERM` the queries in flight
are answered and the subscriptions ended before the process exits:

```ts
import { alxia, health } from '@softistx/alxia';
import { graphql } from '@softistx/alxia-graphql';

const app = alxia({ errors: 'problem' })
	.plugin(health())
	.plugin((app) => graphql(app, { schema }));
app.listen({ port: 4000 });
```

See [the endpoint guide](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/endpoint.md#errors-health-and-shutdown).

## In process

`graphqlExecutor(options)` runs a query or a mutation in the process, with the
same plugins, limits, parse cache and error masking as `graphql()`, and a
server context you pass: for an MCP tool or a job, not a browser.

```ts
import { graphqlExecutor } from '@softistx/alxia-graphql';

const execute = graphqlExecutor({ schema, plugins: [useAuth()] });
const { data, errors } = await execute({ query: '{ me { id } }' }, { viewer });
```

See [the guide](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/executor.md).

## Testing

`graphqlClient` from `@softistx/alxia-graphql/testing` sends operations to the app
in process, through `app.fetch`: no port. It is a subpath, so the main entry
and a production bundle never carry it.

```ts
import { graphqlClient } from '@softistx/alxia-graphql/testing';

const client = graphqlClient(app, { headers: { authorization: `Bearer ${token}` } });
const { status, data, errors } = await client.query(
	'query ($name: String!) { hello(name: $name) }',
	{ variables: { name: 'Ada' } },
);
```

A `TypedDocumentNode` types `data` and the variables. `method: 'GET'` sends
the operation in the URL; `persisted` sends the hash of a persisted operation,
alone when the app allows nothing else (you name `TData`); the client adds no
CSRF header, put yours in `headers`:

```ts
const result = await client.query<{ hello: string }>({ persisted: hash, method: 'GET' });
```

See
[the testing guide](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/testing.md).

## API

| export | |
| --- | --- |
| `graphql(app, options)` | the endpoint: `schema`, `path`, `ide`, `sandbox`, `ws`, `limits`, `caches`, `csrf`, `maskErrors`, `bodyLimit`, and every `createGraxia` option (the older `maxTokens`, `maxNesting`, `parseCache` and `maskedErrors` still map, deprecated) |
| `graphqlExecutor(options)` | `(request: { query, operationName?, variables? }, context, { signal? }?) => Promise<{ data?, errors? }>` with a `dispose()`: a query or mutation in process, through the options of `graphql()` without the route's (`path`, `ide`, `ws`, `bodyLimit`) |
| `ExecutorRequest`, `ExecutorResult`, `ExecutorError`, `ExecutorCall`, `GraphQLExecutor`, `GraphQLExecutorOptions` | its types |
| `GraphQLWsOptions` | `ws`'s options: `path`, `keepAlive` |
| `GraphQLWsContext` | what an operation over WebSocket adds to the context: `connectionParams` |
| `SandboxOptions` | its options: `title`, `initialDocument`, `initialHeaders`, `includeCookies` |
| `GraphQLContext<App, UserContext?>` | what a resolver reads |
| `oncePerRequest(request, key, load)` | `load()`'s value, computed at most once per request object and `key` (a `string`); returns `T`, a promise kept as the same promise, a throw or rejection not kept |
| `clearRequestCache(request)` | empties what `oncePerRequest` kept for that request object; the next call loads again; returns `void` |
| `freshPerMutation(resolvers)` | the same resolvers (same type; an array of maps gives an array) with each function of `Mutation` wrapped to call `clearRequestCache(context)` first: each root mutation field starts empty, its sub-fields share, a query is untouched |
| `fieldRateLimit({ fields, key?, ipv6Prefix?, code? })` | re-exported from `@softistx/graxia`, a plugin, listed first: consumes the number of selections (aliases and fragments expanded) of each chosen field on its limit, keyed by `key(context)` (the client address by default, its IPv6 network under `ipv6Prefix`); 429 `RATE_LIMITED` (`code`) with `retryAfter`, or 400 `FIELD_SELECTED_ONCE` for a `single` field; units spent before a refusal stay spent |
| `limitFromStore(store, policy?)` | an `@softistx/alxia-rate-limit` store as a `FieldLimit`: one consume per unit of cost, stopped at the first refusal (up to `limit + 1` round trips); `policy` may come from `store.policy` and must not differ from it |
| `FieldLimit`, `FieldDecision`, `FieldRule`, `FieldRateLimitOptions`, `CostlessStore` | their types |
| `boundedStream(source, options)` | `source` (an `AsyncIterable` or `AsyncIterator`) as an `AsyncIterableIterator<T>` for a subscription's `subscribe`: ends cleanly after `idleMs` without an event and `totalMs` in all, runs `check` every `checkEveryMs` and before an event when the last check is `checkDebounceMs` old, throws `mapError(error)` when `check` fails or the source itself throws, and calls the source's `return()` on disconnect or any end |
| `BoundedStreamOptions` | its options: `idleMs`, `totalMs`, `checkEveryMs`, `checkDebounceMs?`, `check`, `mapError?`, `signal?` |
| `GraphQLContextInit<App>` | the parameter of a `context` factory that reads `serverContext`, typed from the app: `({ serverContext }: GraphQLContextInit<typeof app>) => …` |
| `ServerContext<Ctx>`, `GraphQLOptions` | its types |
| `GraxiaErrorCode` | graxia's union of refusal codes (`BODY_TOO_LARGE`, `CSRF_HEADER_REQUIRED`, …), re-exported as a type |
| `graphqlClient(app, { path?, headers?, method?, csrfHeader? })` (`@softistx/alxia-graphql/testing`) | `query(document, { variables?, operationName?, headers?, method?, extensions?, persisted? })`, or `query({ persisted })` with no document, in process: `{ status, data?, errors?, response }` |
| `GraphQLClient`, `GraphQLResult`, `QueryDocument`, `QueryOptions`, `PersistedQueryOptions`, `HttpMethod`, `GraphQLClientOptions`, `ResponseError` (`@softistx/alxia-graphql/testing`) | its types |

## Documentation

- [Guide](https://github.com/softistx/alxia/tree/develop/packages/graphql/docs): a page per area — mounting the endpoint, the typed context, graxia's plugins and options, GraphQL over WebSocket, running operations in process, GraphiQL and Apollo Sandbox, and [hardening an API for production](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/guide/production.md) (rate limits, depth limits, introspection, errors, body size, CSRF, persisted operations).
- [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/troubleshooting.md): an error message, and what to do about it.
- [Roadmap](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/roadmap.md): what is coming, and what is not planned.
- [Recipes](https://github.com/softistx/alxia/blob/develop/docs/recipes/README.md): [A GraphQL API](https://github.com/softistx/alxia/blob/develop/docs/recipes/graphql-api.md), [Authenticate requests](https://github.com/softistx/alxia/blob/develop/docs/recipes/authentication.md), [Test an alxia app](https://github.com/softistx/alxia/blob/develop/docs/recipes/testing.md), [Health checks and graceful shutdown](https://github.com/softistx/alxia/blob/develop/docs/recipes/health-and-shutdown.md), and more.
