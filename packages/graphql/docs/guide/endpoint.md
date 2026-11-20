# Mounting the endpoint

This page covers `graphql(app, options)`: where the endpoint is served, what
it answers, which middlewares run before it, and how to test it.

```ts
import { alxia } from '@softistx/alxia';
import { graphql } from '@softistx/alxia-graphql';
import { createSchema } from '@softistx/graxia';

const schema = createSchema()({
	typeDefs: /* GraphQL */ `type Query { hello: String! }`,
	resolvers: { Query: { hello: () => 'world' } },
});

const app = alxia()
	.get('/health', ({ reply }) => reply(200, 'ok'))
	.plugin((app) => graphql(app, { schema })); // GET and POST /graphql

app.listen(3000);
```

```sh
curl localhost:3000/graphql -H 'content-type: application/json' -d '{"query":"{ hello }"}'
# {"data":{"hello":"world"}}
```

## `graphql`

```ts
function graphql<Ctx, Prefix, SchemaCtx, UserCtx = Empty, const Path = '/graphql'>(
	app: Alxia<Ctx, Prefix>,
	options: GraphQLOptions<ServerContext<Ctx>, UserCtx, Path, SchemaCtx>,
): Alxia<Ctx, Prefix>;
```

`graphql` declares a `GET` and a `POST` route at `path` on `app`, and returns
`app`, its type unchanged. Hand it to `app.plugin` as a function, so
it stays in the chain and sees the app as typed so far:

```ts
const app = base.plugin((app) => graphql(app, { schema }));
```

Calling it directly does the same: `graphql(base, { schema })` declares the
routes on `base` and returns it.

### Options

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `schema` | `GraphQLSchemaWithContext<SchemaCtx>` | — | The schema, from graxia's `createSchema` (`@softistx/graxia`) or any tool that types its context. Its context is checked against the app's: see [The typed context](context.md). |
| `path` | `` `/${string}` `` | `'/graphql'` | Where the endpoint is, under the app's prefix. |
| `ide` | `'graphiql' \| 'apollo-sandbox' \| false` | GraphiQL in dev (`isDev`), none otherwise | What a browser gets at the endpoint: see [GraphiQL and Apollo Sandbox](ide.md). |
| `graphiql` | `GraphiQLOptions` of `@softistx/graxia-graphiql` | graxia's | GraphiQL's options, when `ide` is `'graphiql'`. |
| `sandbox` | `SandboxOptions` | — | Apollo Sandbox's options, when `ide` is `'apollo-sandbox'`. |
| `ws` | `boolean \| { path?, keepAlive? }` | `false` | GraphQL over WebSocket too, served by graxia, no extra install: see [GraphQL over WebSocket](websockets.md). |
| `limits` | `{ tokens?, nesting?, bodyBytes? }` | `tokens: 15_000`, `nesting: 1_000` | `tokens` is the most tokens a document may hold and `nesting` the most levels of `{`, `(` and `[`; a longer or deeper one is refused as `GRAPHQL_PARSE_FAILED` before the parser recurses into it. `false` for no cap. Replaces `maxTokens` and `maxNesting`, which still work but are deprecated; a bad value is not rejected where `graphql()` is declared: see [Cap what a request costs](production.md#cap-what-a-request-costs). |
| `caches` | `false \| { parse?: { maxBytes?, max?, ttlMs? } \| false }` | `parse: { maxBytes: 64 MiB, max: 1_024 }` | The cache of parsed documents, bounded by the estimated bytes of its sources (`maxBytes`), its entries and their age. `false` parses every request. Replaces `parseCache`, which still maps (`maxBytes`, `max`, `ttl`). |
| `bodyLimit` | `number` | the app's earlier `bodyLimit()`, else `1_048_576` (1 MiB) | The most bytes a `POST` body may hold: graxia's `limits.bodyBytes`. Past it graxia answers `413` with `extensions.code: 'BODY_TOO_LARGE'`, whether the size is declared or counted. A positive whole number of bytes, else a `GraxiaConfigError` (it extends `Error`) with the message `limits.bodyBytes must be a positive integer`, thrown where `graphql()` is declared, before any route. A `multipart` upload needs a larger one: see [Cap what a request costs](production.md#cap-what-a-request-costs). |
| `cors`, `logging`, `requestId` | removed | — | Throw a `TypeError` naming the fix: `@softistx/alxia-cors` for CORS, graxia's `onUnexpected` and `@softistx/alxia-logger` for logs, graxia's `x-request-id` for the id: see [troubleshooting](../troubleshooting.md#graphqlapp--logging--requestid-or-cors-throws-a-typeerror). |
| `telemetry` | graxia's `telemetry` option | `{ operationSpans: false }` | graxia makes no operation span of its own, so `@softistx/alxia-telemetry`'s is the operation's only one; graxia's parse, validate and execute spans nest under it. `false` turns graxia's telemetry off altogether: see [graxia's own spans](#graxias-own-spans). |
| every other option | | graxia's | `plugins`, `context`, `maskErrors`, `batching`… given to graxia's `createGraxia`, which this package wraps: see [Plugins and options](plugins.md). |

`graphqlEndpoint` is not an option: `path` sets it.

## Where it is served

`path` is joined to the app's prefix, and to the prefix of every app it is
mounted into:

```ts
import { alxia } from '@softistx/alxia';

const api = alxia({ prefix: '/api' })
	.plugin((app) => graphql(app, { schema, path: '/gql' })); // /api/gql

const root = alxia({ prefix: '/v1' }).plugin(api);           // /v1/api/gql

root.routes.map((route) => `${route.method} ${route.path}`); // ['GET /v1/api/gql', 'POST /v1/api/gql']
```

Two endpoints on one app need two paths: declaring the default path twice
throws `GET /graphql is declared twice` when the app is built. Give each its
own path:

```ts
const app = alxia()
	.plugin((app) => graphql(app, { schema }))
	.plugin((app) => graphql(app, { schema: admin, path: '/admin/graphql' }));
```

## Behind the app's middlewares

The endpoint is a route like any other: every middleware given to `use`
**before** it runs first, and one that replies ends the request there. A
guard before it guards it — a plain `(ctx, next)` function, what it passes
`next` typed into each resolver's context:

```ts
const app = alxia()
	.use(({ request, reply }, next) =>
		request.headers.get('authorization') === `Bearer ${Bun.env['API_TOKEN']}`
			? next({ viewer: 'service' })
			: reply(401, { error: 'unauthorized' as const }),
	)
	.plugin((app) => graphql(app, { schema })); // 401 without the token
```

`@softistx/alxia-jwt`'s `bearer()` is that guard for a JWT: `.use(bearer({ jwt }))`
([The typed context](context.md#with-a-token-softistxalxia-jwt)).

A middleware declared **after** `app.plugin` does not run for the endpoint: it
answers without it. Give the observers (`@softistx/alxia-logger`, `@softistx/alxia-cors`,
`@softistx/alxia-secure-headers`, `@softistx/alxia-compress`) to `use` first, so they wrap the
endpoint, and every other request, the 404s included:

```ts
import { alxia } from '@softistx/alxia';
import { cors } from '@softistx/alxia-cors';
import { graphql } from '@softistx/alxia-graphql';
import { logger } from '@softistx/alxia-logger';
import { secureHeaders } from '@softistx/alxia-secure-headers';

const app = alxia()
	.use(logger())
	.use(secureHeaders())
	.use(cors({ origin: 'https://app.example.com' }))
	.plugin((app) => graphql(app, { schema }));
```

A guard given to the app's `use` (`bearer`, a required session) also runs on
a request no route matches: an anonymous request to a missing path is a 401,
not a 404. The order is core's, explained in
[Middlewares](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/middleware.md).

What the middlewares added is in each resolver's context: that is the next page,
[The typed context](context.md).

## What it answers

graxia answers the request; the package passes its status, headers and body
through as the route's reply, and adds a `Content-Security-Policy` to an
IDE page ([GraphiQL and Apollo Sandbox](ide.md)).

| Request | Answer |
| --- | --- |
| `POST` with `{"query": …}` | `200` and `{"data": …}`, with `errors` beside it when a resolver failed |
| `GET ?query=…` | the same, for a query; a mutation is a `405` |
| `POST` a subscription with `Accept: text/event-stream` | `200`, a `text/event-stream` of results ([subscriptions](plugins.md#subscriptions)) |
| a WebSocket upgrade offering `graphql-transport-ws`, `ws` on | `101`, then queries, mutations and subscriptions over the socket ([GraphQL over WebSocket](websockets.md)); with `ws` off, no `101` |
| `GET` from a browser (`Accept: text/html`), no `query` | the IDE page; with `ide: false`, a GraphQL answer (`Must provide a query string.`) |
| a middleware replied first | that middleware's reply, such as a `401` |

```text
POST {"query":"{ nope }"}             → 200 {"errors":[{"message":"Cannot query field \"nope\" on type \"Query\".", … "extensions":{"code":"GRAPHQL_VALIDATION_FAILED"}}]}
GET  ?query=mutation { m }            → 405 {"errors":[{"message":"Can only perform a mutation operation from a POST request.","extensions":{"code":"BAD_REQUEST"}}]}
POST {}                               → 200 {"errors":[{"message":"Must provide query string.","extensions":{"code":"BAD_REQUEST"}}]}
```

Both methods answer a body to read as GraphQL, whatever its status, and
the replies of the middlewares before them — a guard's `401`, say.

## The operation in the log and the trace

Every call is a `POST /graphql`, so the route alone cannot tell `GetNotes`
from `AddNote`. For each operation graxia executes or subscribes to,
`graphql()` reports its type and name to the middlewares around it
(`reportOperation` of `@softistx/alxia`, a graxia plugin it adds after yours),
and no package imports another: `@softistx/alxia-logger` adds `operationName` and
`operationType` to the request's line, and `@softistx/alxia-telemetry` names its
span `query GetNotes` with `graphql.operation.name` and
`graphql.operation.type`. Give both to `use` before `graphql()`:

```ts
const app = alxia()
	.use(logger())
	.use(telemetry({ service: 'notes' }))
	.plugin((app) => graphql(app, { schema }));
```

```json
{"message":"POST /graphql 200","status":200,"operationName":"GetNotes","operationType":"query"}
```

- A batched body (`batching`, an array) is one line and one span: the type
  is `batch`, the names are listed, `GetNotes,AddNote`.
- An anonymous operation has a type and no name.
- A request refused before it executes (a syntax error, a document that
  fails validation) names no operation: its line is the plain
  `POST /graphql`.
- Your own middleware reads it with `operationOf(ctx)` after `next()`.
- Over `ws: true`, each operation on a socket is a line and a span of its
  own, told to the observers around the upgrade
  ([WebSocket guide](websockets.md#logging-and-tracing)).

### graxia's own spans

`graphql()` sets graxia's `telemetry` to `{ operationSpans: false }`, over
HTTP and over a WebSocket alike. graxia then makes no request or operation
span of its own, so `@softistx/alxia-telemetry`'s span is the operation's only one,
and its step spans (`graphql.parse`, `graphql.validate`, `graphql.execute`)
are children of that span, which is active when the request arrives. With
no span active (no `@softistx/alxia-telemetry` in front), graxia spans the request
and the operation itself, as usual. Pass `telemetry: { resolverSpans: true }`
(or any other graxia telemetry option) to add resolver spans: the
`operationSpans: false` default stays under the object you pass, and
`operationSpans: true` brings graxia's operation span back (and doubles
`@softistx/alxia-telemetry`'s). `telemetry: false` turns graxia's telemetry off
altogether, step spans included. See graxia's telemetry guide for the options.

## Errors, health and shutdown

**GraphQL errors stay GraphQL's.** A resolver that throws, a query that
does not validate, is an entry of `errors[]` in graxia's answer — inside a
`200`, as the GraphQL over HTTP specification has it — whatever
`@softistx/alxia`'s `errors` option says. `alxia({ errors: 'problem' })`
applies to the HTTP layer around the endpoint: `@softistx/alxia-jwt`'s 401 before
it, a middleware's 500, a `PUT` at its
path (405) — each an `application/problem+json` problem. A refusal graxia
builds (a body past `bodyLimit` is `413 BODY_TOO_LARGE`) keeps graxia's JSON
format and its `extensions.code`
([core's errors guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/errors.md#graphql)).

```text
POST {"query":"{ boom }"}      → 200 {"data":{"boom":null},"errors":[{"message":"Unexpected error.", …}]}
POST without a token           → 401 application/problem+json {"type":"about:blank","title":"Unauthorized", …}
```

**Probes and the drain.** `@softistx/alxia`'s `health()` mounts beside the
endpoint, and `listen`'s graceful shutdown covers it: on `SIGTERM` a
query or a mutation in flight is answered, and a subscription over
server-sent events ends — its stream cancelled as when the client leaves,
the client reading the end and reconnecting elsewhere — so the drain does
not wait for it until `shutdownTimeout`.

```ts
import { alxia, health } from '@softistx/alxia';
import { bearer } from '@softistx/alxia-jwt';
import { graphql } from '@softistx/alxia-graphql';

const app = alxia({ errors: 'problem' })
	.plugin(health({ checks: { db: () => sql`select 1` } }))
	.use(bearer({ jwt }))
	.plugin((app) => graphql(app, { schema }));

app.listen({ port: 4000 }); // SIGTERM: /ready 503, queries answered, subscriptions ended, exit 0
```

## Testing it

The endpoint runs in process through `app.fetch`, like every alxia route:
no server, no port. `graphqlClient` from `@softistx/alxia-graphql/testing` sends the
operation and reads the answer; graxia writes nothing to the console for a request, and
reports unexpected failures through `onUnexpected`.

```ts
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { graphql } from '@softistx/alxia-graphql';
import { graphqlClient } from '@softistx/alxia-graphql/testing';
import { createSchema } from '@softistx/graxia';

const schema = createSchema()({
	typeDefs: /* GraphQL */ `type Query { hello(name: String!): String! }`,
	resolvers: { Query: { hello: (_, { name }: { name: string }) => `hello ${name}` } },
});

const app = alxia().plugin((app) => graphql(app, { schema }));

describe('graphql', () => {
	test('hello', async () => {
		const { data } = await graphqlClient(app).query(
			'query ($name: String!) { hello(name: $name) }',
			{ variables: { name: 'Ada' } },
		);
		expect(data).toEqual({ hello: 'hello Ada' });
	});
});
```

Headers, a custom path, typed documents and the HTTP status are in
[Testing the endpoint](testing.md).

## See also

- [The typed context](context.md): what a resolver reads, and the compile
  error when the app does not build it.
- [Plugins and options](plugins.md): plugins, errors, subscriptions,
  CORS.
- [GraphiQL and Apollo Sandbox](ide.md): the page a browser gets.
- [GraphQL over WebSocket](websockets.md): `ws`, for `graphql-ws`
  clients.
