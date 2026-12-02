# Roadmap

What `@softistx/alxia-graphql` gives an app, and what is coming. This page is a
direction, not a commitment: the version something shipped in is the only
number on it. Every release, with each change it made, is in
[`CHANGELOG.md`](https://github.com/softistx/alxia/blob/develop/packages/graphql/CHANGELOG.md).

## Now

- **Moving to the `@softistx` scope.** The package is now `@softistx/alxia-graphql` (it was `@alxia/graphql`). Same code and API; replace the dependency and the imports ([migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md)). The old name is deprecated.

## Next

## Later

- **A configurable WebSocket message limit.** A `subscribe` message over the
  socket is bounded by Bun's `maxPayloadLength` (16 MiB by default), not by
  `bodyLimit`. A `ws` option would set the limit the way `bodyLimit` does
  for a `POST`.

## Shipped

### Unreleased

- **A `socket` handle on the WebSocket context.** `close(code?, reason?)` lets a plugin close a connection after `connection_init` (an expired token, a disabled user).

- **graxia 0.10.** `@graxia/core` `^0.10.0` (and `@graxia/graphiql` `^0.2.4`) is the peer floor: an error's `extensions.http.status` and headers set the HTTP response again, as under Yoga, and `errorHttp: false` turns it off. `freshPerMutation` takes the array of resolver maps `createSchema` accepts and returns it as an array. A field defined twice across maps throws (graxia's rule, not last wins). The migration guide covers `janusGraxia` and `extensions['http']`.
- **Runs on graxia.** `@alxia/graphql` serves the endpoint with `@graxia/core` (0.10) instead of graphql-yoga: graxia's plugins (and Envelop's through `@graxia/envelop`), limits, caches, refusal codes, CSRF check, server-sent events and WebSocket, and `@graxia/graphiql` for the IDE. A breaking release: see [Migrating to graxia](migrating-to-graxia.md).
- **Two temporary workarounds dropped.** graxia 0.8.0 ships `telemetry.operationSpans: false` (graxia#137) and hands a plugin the `serverContext` at validation (graxia#135), so `graphql()` sets `telemetry: { operationSpans: false }` and a validation failure over a socket reaches its observers natively; a throwing subscription source is seen by `onResultChunk` too (graxia#136).
- **Body limit and refusal codes from graxia.** `bodyLimit` is graxia's `limits.bodyBytes`: a body past it is a `413` with `extensions.code: 'BODY_TOO_LARGE'`, a form or `application/graphql` body a `415 UNSUPPORTED_MEDIA_TYPE`, and every refusal graxia builds has a stable code (`GraxiaErrorCode` is re-exported as a type); `@graxia/core` `^0.9.0` was the peer floor (now `^0.10.0`) ([guide](guide/production.md#cap-what-a-request-costs)).
- **`sameOrigin()` removed.** The Yoga-era plugin is gone with no shim: a cookie-authenticated endpoint uses graxia's `csrf: { sameOrigin: true }` (a foreign `Origin` is refused), beside the CSRF header check that is on by default ([guide](guide/production.md#csrf-for-a-cookie-authenticated-api)).
- **`fieldRateLimit`.** A graxia plugin that counts every selection of chosen fields (aliases and fragments expanded) and consumes that cost on a limit keyed by the client, answering a 429 `RATE_LIMITED` (or the `code` you pass) with `retryAfter`, the client grouped by its IPv6 network under `ipv6Prefix`; `limitFromStore` adapts an `@alxia/rate-limit` store, `single` refuses a field written twice ([guide](guide/production.md#count-a-field-not-a-request)).
- **`graphqlExecutor(options)`.** A query or a mutation run in process through the same graxia setup as `graphql()` (plugins, token and nesting limits, parse cache, error masking), with a server context the caller gives, for an MCP tool or a job ([guide](guide/executor.md)).

### 0.9.2

- **A declared oversize body refused where `bodyLimit()` stands.** With
  `@alxia/core` 0.16.0, a `Content-Length` past the limit is refused at the
  app's `bodyLimit()`, before the middlewares after it, and the endpoint
  leaves an inherited limit there. The endpoint's own `bodyLimit` option, or
  the 1 MiB default, refuses at the head of the endpoint's steps. A chunked
  body is still refused at the read, with Yoga's headers.

### 0.9.0

- **Bounded parsing.** A document may hold 15 000 tokens (`maxTokens`, `false`
  to opt out); a longer one is refused as `GRAPHQL_PARSE_FAILED`. The parse
  cache is bounded by weight, 64 MiB per endpoint (`parseCache`), in place of
  Yoga's, which has no size bound. A `POST` body may hold 1 MiB (`bodyLimit`)
  unless the app declared its own limit; the 413 keeps the headers Yoga's
  plugins set and logs nothing. A query over 15 000 tokens and an upload past
  1 MiB need an option ([production guide](guide/production.md#cap-what-a-request-costs)).

### 0.8.0

- **`GET` and persisted operations in the test client.** `graphqlClient`
  sends `method: 'GET'` with the operation in the URL, and `persisted`, the
  hash of a registered operation, with no document, so an app that allows
  nothing else can be tested; it adds no CSRF header of its own ([testing guide](guide/testing.md#persisted-operations)).

### 0.7.0

- **A test client.** `graphqlClient(app)` from `@alxia/graphql/testing`
  sends a query, its variables and headers to the endpoint in process, and
  returns `{ status, data, errors, response }`; a `TypedDocumentNode` types
  the answer; `app` is anything with a `fetch(Request)` ([testing guide](guide/testing.md)).

### 0.6.0

- **Each operation over a socket.** Over `ws: true`, every query, mutation and subscription on a socket is told to the observers around its upgrade, from its `subscribe` message to its end, with whether it was answered with errors: `@alxia/logger` writes a line for each, `@alxia/telemetry` a span, a child of the upgrade's, named `subscription OnNote` ([WebSocket guide](guide/websockets.md#logging-and-tracing)).

### 0.5.0

- **The operation, told to the observers.** Each operation the endpoint executes is reported to the middlewares around it: `@alxia/logger` writes `operationName` and `operationType` on the request's line, `@alxia/telemetry` names its span `query GetNotes` with `graphql.operation.name` and `graphql.operation.type`. A batched body is one line and one span, `batch`, with every name ([endpoint guide](guide/endpoint.md#the-operation-in-the-log-and-the-trace)).

### 0.4.0

- **GraphQL over WebSocket.** `ws: true` serves the endpoint over
  WebSocket too, with the `graphql-transport-ws` protocol of `graphql-ws`
  — Apollo Client's and urql's default — beside server-sent events: the
  upgrade runs the app's middlewares, so a guard refuses the socket and a
  resolver reads what they added; each operation runs through Yoga's
  plugins, with the client's `connectionParams` in its context; a
  shutdown closes the sockets with 1001 and completes their subscriptions
  ([WebSocket guide](guide/websockets.md)).

### 0.3.0

- **GraphiQL in dev alone, under a pinned policy.** Without `ide`, a
  browser gets GraphiQL only while the serving app is in dev
  (`NODE_ENV=development`, or `alxia({ dev: true })`); `ide: 'graphiql'`
  serves it everywhere. Its `Content-Security-Policy` allows the one
  pinned `@graphql-yoga/graphiql` folder it loads from, the Monaco workers
  included, and no frame ([IDE guide](guide/ide.md)).
- **Subscriptions drained on shutdown.** When the app starts shutting
  down — `SIGTERM`, `SIGINT`, `stop()` — a subscription over server-sent
  events ends, so `@alxia/core`'s drain answers the queries in flight and
  exits without waiting for it; `health()` probes mount beside the
  endpoint, and GraphQL errors stay in `errors[]` under core's problem
  details ([endpoint guide](guide/endpoint.md#errors-health-and-shutdown)).

### 0.1.0

- **GraphQL Yoga as a route.** `graphql(app, options)` serves a schema at
  `GET` and `POST` `/graphql`, or any `path`, under the app's prefix and
  the prefix of every app it is mounted into. The endpoint runs behind the
  app's middlewares like any route: a guard given to `use` before it guards it, and its
  reply is part of the endpoint's type.
- **The app's context in every resolver, typed and checked.**
  `GraphQLContext<typeof app>` types a schema with Yoga's context and
  everything the app's middlewares add — a user, a database handle — plus `set`,
  through which a resolver sets a header or a cookie. A schema whose
  resolvers read what the app does not build is a compile error naming the
  missing field, and `GraphQLContext` of anything but an app is a message
  that fails the first resolver reading a field.
- **Yoga whole.** Every Yoga option passes through: its plugins and
  Envelop's, the `context` factory, error masking, batching, logging.
  Subscriptions are served over server-sent events.
- **An IDE, or none.** A browser at the endpoint gets Yoga's GraphiQL by
  default, or Apollo Sandbox pointed at the address it was opened at —
  `https` behind a proxy that terminates TLS — each with
  a `Content-Security-Policy` that lets it load; `ide: false` turns it off.
- **CORS left to the app.** Yoga's own CORS is off, so `@alxia/cors`
  answers for the whole app, the endpoint included.
