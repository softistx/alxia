# Troubleshooting

Each entry is headed by the text you see: a TypeScript error, an exception
thrown when the app is built, or a response from the endpoint. Problems that
show no message, or only the browser's, are under [Traps](#traps), by
symptom.

**Install**

- [`Cannot find package 'graphql-yoga' from '…/@alxia/graphql/dist/index.js'`](#cannot-find-package-graphql-yoga-from-alxiagraphqldistindexjs)
- [`@alxia/graphql: graphql(app, { ws }) serves GraphQL over WebSocket with the optional peer graphql-ws, which is not installed: bun add graphql-ws`](#alxiagraphql-graphqlapp--ws--serves-graphql-over-websocket-with-the-optional-peer-graphql-ws-which-is-not-installed-bun-add-graphql-ws)

**Types**

- [`the schema's resolvers read a context the app does not build: missing …`](#the-schemas-resolvers-read-a-context-the-app-does-not-build-missing-)
- [`Property 'viewer' does not exist on type '{ readonly '~error': "GraphQLContext needs the type of an app: GraphQLContext<typeof app>"; } & YogaInitialContext'`](#property-viewer-does-not-exist-on-type--readonly-error-graphqlcontext-needs-the-type-of-an-app-graphqlcontexttypeof-app---yogainitialcontext)
- [`Property 'viewer' does not exist on type 'YogaInitialContext'`](#property-viewer-does-not-exist-on-type-yogainitialcontext)
- [`Property 'query' does not exist on type 'YogaInitialContext & ServerContext<…>'`](#property-query-does-not-exist-on-type-yogainitialcontext--servercontext)
- [`Type 'true' is not assignable to type 'GraphiQLOptions | GraphiQLOptionsFactory<…> | undefined'`](#type-true-is-not-assignable-to-type-graphiqloptions--graphiqloptionsfactory--undefined)
- [`'graphqlEndpoint' does not exist in type 'GraphQLOptions<…>'`](#graphqlendpoint-does-not-exist-in-type-graphqloptions)
- [``Type '"gql"' is not assignable to type '`/${string}`'``](#type-gql-is-not-assignable-to-type-string)

**Startup**

- [`TypeError: GET /graphql is declared twice`](#typeerror-get-graphql-is-declared-twice)
- [`GraxiaConfigError: limits.bodyBytes must be a positive integer`](#graxiaconfigerror-limitsbodybytes-must-be-a-positive-integer)
- [`TypeError: graphql(app, { ws: { keepAlive: 0 } }): keepAlive is the milliseconds between pings, a positive number, or false for none`](#typeerror-graphqlapp--ws--keepalive-0---keepalive-is-the-milliseconds-between-pings-a-positive-number-or-false-for-none)

**Responses**

- [`200 {"errors":[{"message":"Unexpected error.", … "code":"INTERNAL_SERVER_ERROR"}}]}`](#200-errorsmessageunexpected-error--codeinternal_server_error)
- [`403 CSRF_HEADER_REQUIRED` from the test client](#403-csrf_header_required-from-the-test-client)
- [`PersistedQueryNotFound` or `PersistedQueryOnly`](#persistedquerynotfound-or-persistedqueryonly)
- [`405 {"error":"method_not_allowed"}` on `OPTIONS /graphql`](#405-errormethod_not_allowed-on-options-graphql)
- [`405 {"errors":[{"message":"Can only perform a mutation operation from a POST request."}]}`](#405-errorsmessagecan-only-perform-a-mutation-operation-from-a-post-request)
- [`406` with an empty body](#406-with-an-empty-body)
- [`413 … "code":"BODY_TOO_LARGE"` on `POST /graphql`](#413--codebody_too_large-on-post-graphql)
- [`415 … "code":"UNSUPPORTED_MEDIA_TYPE"`](#415--codeunsupported_media_type)
- [`graphqlExecutor runs queries and mutations, not a subscription.`](#graphqlexecutor-runs-queries-and-mutations-not-a-subscription)
- [`The operation was aborted.` from `graphqlExecutor`](#the-operation-was-aborted-from-graphqlexecutor)
- [`Syntax Error: Document contains more than 15000 tokens. Parsing aborted.`](#syntax-error-document-contains-more-than-15000-tokens-parsing-aborted)
- [`Syntax Error: Document is nested more than 1000 levels deep. Parsing aborted.`](#syntax-error-document-is-nested-more-than-1000-levels-deep-parsing-aborted)
- [`Syntax Error: Document is nested too deeply to parse.`](#syntax-error-document-is-nested-too-deeply-to-parse)
- [`{"errors":[{"message":"Must provide query string."}]}`](#errorsmessagemust-provide-query-string)
- [`4406 Subprotocol not acceptable`](#4406-subprotocol-not-acceptable)

**Traps**

- [The endpoint answers without a guard declared after it](#the-endpoint-answers-without-a-guard-declared-after-it)
- [The logger, CORS or secure headers miss the endpoint](#the-logger-cors-or-secure-headers-miss-the-endpoint)
- [An anonymous request to a missing path is a 401](#an-anonymous-request-to-a-missing-path-is-a-401)
- [A WebSocket client cannot connect: `Expected 101 status code`](#a-websocket-client-cannot-connect-expected-101-status-code)
- [An idle subscription over SSE is reset after about 10 seconds](#an-idle-subscription-over-sse-is-reset-after-about-10-seconds)
- [The IDE page is blank](#the-ide-page-is-blank)
- [GraphiQL is served in production](#graphiql-is-served-in-production)
- [GraphiQL does not open in development, or in a test](#graphiql-does-not-open-in-development-or-in-a-test)

## Install

### `Cannot find package 'graphql-yoga' from '…/@alxia/graphql/dist/index.js'`

**When:** importing `@alxia/graphql`, before any of your code runs. The same
message names `graphql` when that one is missing; `tsc` reports either as
`TS2307: Cannot find module 'graphql-yoga'`.

**Why:** `graphql-yoga` and `graphql` are peers: the package declares no
dependency, so the app installs them.

**Fix:**

```sh
bun add @alxia/graphql graphql-yoga graphql
```

With `graphql` 17, `graphql-yoga` must be 5.22 or later: an older Yoga
declares `graphql ^15.2.0 || ^16.0.0`, and `bun install` warns about an
incorrect peer. `bun add graphql-yoga@latest` updates it.

### `@alxia/graphql: graphql(app, { ws }) serves GraphQL over WebSocket with the optional peer graphql-ws, which is not installed: bun add graphql-ws`

**When:** a client opens a socket on an endpoint mounted with `ws` on. The
upgrade is answered with a `500`, and the server logs this error; the
client sees its socket fail to open (`Expected 101 status code` in Bun).

**Why:** `graphql-ws` is an optional peer, loaded on the first upgrade: an
app that leaves `ws` off never needs it, so it is not installed with
`@alxia/graphql`.

**Fix:**

```sh
bun add graphql-ws
```

## CSRF

### `CSRF_HEADER_REQUIRED`

A `GET`, or a `POST` that is not JSON, was answered 403: it carries none of
the CSRF headers graxia asks for by default. Send one of `x-graphql-csrf`,
`graphql-require-preflight`, `apollo-require-preflight` or
`x-apollo-operation-name`, or set `csrf: false` on `graphql()`.

### `sameOrigin` or `renderSandbox` is not exported

Both were removed with Yoga. The origin check is graxia's `csrf: { sameOrigin: true }`
(off by default; the CSRF header check is on); the Sandbox page is `ide: 'apollo-sandbox'`.

### `graphql(app, { logging })`, `requestId` or `cors` throws a `TypeError`

These options were Yoga's and are gone. Unexpected failures go to
`onUnexpected` (`console.error`, off in production); log requests with
`@alxia/logger`; mount `@alxia/cors` on the app before `graphql()`.

## Types

These are what `tsc` prints. Codes are those with `exactOptionalPropertyTypes`
off; with it on, an assignment error is `TS2375` instead of `TS2322`, with
the same last line.

### `the schema's resolvers read a context the app does not build: missing …`

**When:** `graphql(app, { schema })`, where `…` names a field: `missing user`,
`missing viewer`. With several missing, each is a member of a union.

```text
error TS2322: Type 'GraphQLSchemaWithContext<…>' is not assignable to type 'GraphQLSchema & { _context?: … } & "the schema's resolvers read a context the app does not build: missing user"'.
```

**Why:** the schema was typed with `GraphQLContext<typeof base>`, and its
resolvers read what `base`'s middlewares add, but `graphql` was given an app that
does not run those middlewares: another app, or the endpoint declared before the
`derive` or the guard.

**Fix:** mount the endpoint on the app the schema was typed from, after its
middlewares ([The typed context](guide/context.md)):

```ts
const base = alxia().use(bearer({ jwt }));                       // adds user
const schema = createSchema<GraphQLContext<typeof base>>({ … });
const app = base.plugin((app) => graphql(app, { schema }));         // not alxia().plugin(…)
```

**When the missing field comes from the `context` option** — `missing
loaders`, though `context` returns `loaders` — the function reads its
argument without a type annotation, so TypeScript does not infer what it
returns. Annotate the argument:

```ts
graphql(app, {
	schema,
	context: ({ users }: GraphQLContext<typeof base>) => ({ loaders: createLoaders(users) }),
});
```

### `Property 'viewer' does not exist on type '{ readonly '~error': "GraphQLContext needs the type of an app: GraphQLContext<typeof app>"; } & YogaInitialContext'`

**When:** a resolver of a schema typed `createSchema<GraphQLContext<X>>`
reads a field, and `X` is not an alxia app: a function returning one, a
schema, a route. Passed to `graphql(app, { schema })` anyway, the schema is
refused with `missing ~error`.

**Why:** `GraphQLContext` reads the context from an app's type. Given
anything else, it is this message, and holds none of the app's fields.

**Fix:** give it the app's type:

```ts
const makeApp = () => alxia().decorate({ users });
const base = makeApp();
createSchema<GraphQLContext<typeof base>>({ … });   // not GraphQLContext<typeof makeApp>
```

### `Property 'viewer' does not exist on type 'YogaInitialContext'`

**When:** a resolver of a schema created with `createSchema({ … })`, no type
argument, reads what the app's middlewares add.

**Why:** an untyped schema's context is Yoga's alone. The field is there at
runtime; its type is not.

**Fix:**

```ts
const schema = createSchema<GraphQLContext<typeof base>>({ … });
```

### `Property 'query' does not exist on type 'YogaInitialContext & ServerContext<…>'`

**When:** a resolver reads `query`, `headers`, `cookies`, `body`, `reply` or
`redirect` from its context, as a route handler would.

**Why:** those are the route's, and mean nothing to a resolver: the request
is a GraphQL request, and a resolver answers a field, not the request.
`params` is there, but it is Yoga's: the GraphQL `query`, `variables` and
`operationName`.

**Fix:** read a header or a cookie from `request`, and set them on the
response with `set`:

```ts
const resolvers = {
	Query: {
		locale: (_: unknown, __: unknown, { request, set }: GraphQLContext<typeof base>) => {
			set.headers.set('vary', 'accept-language');
			return request.headers.get('accept-language') ?? 'en';
		},
	},
};
```

### `Type 'true' is not assignable to type 'GraphiQLOptions | GraphiQLOptionsFactory<…> | undefined'`

**When:** `graphql(app, { schema, graphiql: true })`, or `false`.

**Why:** `ide` decides whether there is a GraphiQL; `graphiql` takes only
its options.

**Fix:**

```ts
graphql(app, { schema, ide: 'graphiql', graphiql: { title: 'Users API' } });
graphql(app, { schema, ide: false });
```

### `'graphqlEndpoint' does not exist in type 'GraphQLOptions<…>'`

**When:** passing Yoga's `graphqlEndpoint`.

```text
error TS2353: Object literal may only specify known properties, and 'graphqlEndpoint' does not exist in type 'GraphQLOptions<…>'.
```

**Why:** the endpoint is a route of the app, and its path is joined to the
app's prefix; Yoga is told the result.

**Fix:**

```ts
graphql(app, { schema, path: '/gql' });   // served at <prefix>/gql
```

### ``Type '"gql"' is not assignable to type '`/${string}`'``

**When:** `path` does not start with `/`.

**Fix:**

```ts
graphql(app, { schema, path: '/gql' });
```

## Startup

### `TypeError: GET /graphql is declared twice`

**When:** building the app, at the second `graphql(…)` on it, or at a
`get('/graphql', …)` beside the endpoint.

**Why:** each `graphql` call declares `GET` and `POST` at its `path`, and
two endpoints with the default path collide. `plugin((app) => graphql(app, …))`
declares the routes on the app it is called on, so calling it twice on the
same `base` — for two variants of an app — declares them twice there.

**Fix:** a `path` for each endpoint, or one `graphql` per app:

```ts
const app = alxia()
	.plugin((app) => graphql(app, { schema }))
	.plugin((app) => graphql(app, { schema: admin, path: '/admin/graphql' }));
```

For two variants on one base, build each on a fork of it
([Several apps on one base](../../core/docs/guide/groups-and-plugins.md#several-apps-on-one-base-fork)):

```ts
import { defineMiddleware } from '@alxia/core';
import { graphql } from '@alxia/graphql';
import { base } from './context';
import { schema } from './schema';

export const app = base.fork().plugin((app) => graphql(app, { schema }));
const fakeViewer = defineMiddleware((_ctx, next) => next({ viewer: { id: 'ada' } }));
const testApp = base.fork().use(fakeViewer).plugin((app) => graphql(app, { schema }));
```

### `TypeError: graphql(app, { ws: { keepAlive: 0 } }): keepAlive is the milliseconds between pings, a positive number, or false for none`

**When:** declaring `graphql(app, { ws: { keepAlive } })` with `0`, a
negative number, `NaN` or `Infinity` — anything but a finite positive number; the message names the value given.

**Why:** `keepAlive` is the interval of each socket's pings: `0` would
ping in a loop.

**Fix:** give the milliseconds between pings, or `false` for none:

```ts
graphql(app, { schema, ws: { keepAlive: 30_000 } });
```

### `GraxiaConfigError: limits.bodyBytes must be a positive integer`

**When:** declaring `graphql(app, { bodyLimit })` (or `limits: { bodyBytes }`)
with `0`, a negative number, a fraction, `NaN`, `Infinity` or a string.

**Why:** `bodyLimit` is graxia's `limits.bodyBytes`, a count of bytes that
graxia checks where `graphql()` is declared.

**Fix:** a positive whole number of bytes:

```ts
graphql(app, { schema, bodyLimit: 5 * 1024 * 1024 });
```

### `TypeError: graphql(app, { maxTokens }): maxTokens is the most tokens a document may hold, a positive whole number, or false for none; got …`

**When:** declaring `graphql(app, { maxTokens })` with `0`, a negative number,
a fraction, `NaN` or a string; the message names the value given.

**Why:** `maxTokens` is a count of tokens.

**Fix:** a positive whole number, or `false` for no cap:

```ts
graphql(app, { schema, maxTokens: 30_000 });
```

### `TypeError: graphql(app, { parseCache, parserAndValidationCache }): give one: …`, `parseCache.maxBytes`, `parseCache.max` or `parseCache.ttl … a positive whole number`, or `parseCache is an object of cache sizes …`

**When:** declaring `graphql()` with both `parseCache` and Yoga's
`parserAndValidationCache`, or with a `parseCache.maxBytes`, `max` or `ttl`
that is not a positive whole number, or with a `parseCache` that is neither
an object nor `false` (`true`, `null`, a number, a string).

**Why:** `parseCache` sizes alxia's bounded cache and
`parserAndValidationCache` replaces it with yours, so the two cannot both
apply.

**Fix:** give one:

```ts
graphql(app, { schema, parseCache: { maxBytes: 16 * 1024 * 1024 } });
```

## Responses

### `graphqlExecutor runs queries and mutations, not a subscription.`

**When:** `graphqlExecutor(...)` is given a document whose operation is a
subscription; the answer is `{ errors: [{ extensions: { code:
'SUBSCRIPTION_NOT_SUPPORTED' } }] }`.

**Why:** the executor answers once, with the endpoint's JSON body. A
subscription streams.

**Fix:** serve the subscription through `graphql(app, { schema })` (SSE, or
`ws: true`), and use the executor for queries and mutations
([guide](guide/executor.md)).

### `Too many attempts, try again later` (`RATE_LIMITED`, 429)

**When:** an operation selects a field given to `fieldRateLimit` more often
than its limit allows; nothing executed. `extensions.retryAfter` and the
`Retry-After` header are the wait in seconds. The code is `RATE_LIMITED`
unless the `code` option says otherwise (`TOO_MANY_ATTEMPTS`, say). Under
`batching` the refused element is an error in a 200 array with no
`Retry-After`: read `extensions.retryAfter`.

**Why:** every selection counts, aliases and fragments included, so one
request with 300 aliases costs 300, and the units spent before a refusal stay
spent.

**Fix:** wait, or raise the limit. A client that really needs several
selections sends them over several requests.

### `<field> may be selected once per operation` (`FIELD_SELECTED_ONCE`, 400)

**When:** a field declared `{ limit, single: true }` is written more than once
in the executed operation, with another response key or other arguments;
nothing is consumed. The same selection reached twice (through a fragment)
counts once.

**Fix:** select the field once per operation.

### `TypeError: fieldRateLimit({ fields }): fields maps each field name to count to its limit, and holds at least one`

**When:** `fieldRateLimit` is declared with no `fields`, or with none inside.

**Fix:** name the fields to count: `fieldRateLimit({ fields: { signIn: limit } })`.

### `TypeError: fieldRateLimit({ fields: { signIn } }): a limit has a consume(key, cost) method, or is { limit, single? }`

**When:** a field's value is neither a limit nor `{ limit, single? }`, a
`RateLimitStore` passed as it is, say.

**Fix:** adapt the store with `limitFromStore(store, { limit, windowMs })`, or
give an object with `consume(key, cost)`.

### `TypeError: fieldRateLimit: ipv6Prefix must be a whole number from 0 to 128`

**When:** `ipv6Prefix` is not a whole number from 0 to 128.

**Fix:** use `64` for a subscriber's network, or leave it out to count each address.

### `TypeError: fieldRateLimit: ipv6Prefix applies to the default key, and a key of your own was given`

**When:** `fieldRateLimit` is given both `ipv6Prefix` and `key`.

**Fix:** drop one, or group the address in your own key with `ipv6Network` from `@alxia/rate-limit`.

### `TypeError: fieldRateLimit: code is a non-empty string`

**When:** `code` is an empty string or not a string.

**Fix:** give the `extensions.code` you want, or leave it out for `RATE_LIMITED`.

### `TypeError: limitFromStore: limit must be a whole number of 1 or more` and `… differs from the store's policy …`

**When:** `limitFromStore` is given a `limit` or `windowMs` that is not a whole
number of 1 or more, none with a store that has no policy, or numbers that
differ from the store's own `policy`.

**Fix:** give whole numbers, or leave the policy out for a store that has one.

### `The operation was aborted.` from `graphqlExecutor`

**When:** a call with a `signal` that aborted (before the call, or while it
ran) no longer rejects; a spec or a caller that expects a rejection fails.

**Why:** the executor resolves `{ errors: [{ extensions: { code: 'OPERATION_ABORTED' } }] }`,
with no `data`, as the endpoint answers a client that left.

**Fix:** read the code instead of catching:

```ts
const { errors } = await execute(request, context, { signal });
if (errors?.[0]?.extensions?.code === 'OPERATION_ABORTED') return;
```

### `Syntax Error: Document contains more than 15000 tokens. Parsing aborted.`

**When:** a query is answered with `GRAPHQL_PARSE_FAILED` (400 under
`application/graphql-response+json`, 200 under `application/json`) and this
message. graphql 16 words it `more that`, 17 `more than`.

**Why:** a document may hold 15 000 tokens by default (`maxTokens`),
so that no request makes the server parse and keep an unbounded one. A
generated query or a screen with many inlined fragments can pass it; a
client that worked before is refused.

**Fix:** raise the limit to what your largest real query needs, or turn it
off. Persisted operations keep clients from sending large documents at all
([Persisted operations](guide/production.md#persisted-operations-briefly)):

```ts
graphql(app, { schema, maxTokens: 30_000 }); // or false
```

### `Syntax Error: Document is nested more than 1000 levels deep. Parsing aborted.`

**When:** a query is answered with `GRAPHQL_PARSE_FAILED` (400 under
`application/graphql-response+json`, 200 under `application/json`) and this
message. A document that overflowed the stack anyway has
[its own entry](#syntax-error-document-is-nested-too-deeply-to-parse).

**Why:** a document may nest 1 000 levels of `{`, `(` and `[` by default
(`maxNesting`). graphql-js parses by recursion and overflows the stack a few
thousand levels down, under `maxTokens`; without the limit that was a 500
`Unexpected error.`, logged. A real query nests a dozen levels, so this is
a hostile or generated document.

**Fix:** if a generated query really nests deeper, raise the limit, within
what your runtime's stack parses (several thousand levels: about 10 000 on
Bun's main thread, fewer in a Worker), or turn it off:

```ts
graphql(app, { schema, maxNesting: 2_000 }); // or false
```

### `Syntax Error: Document is nested too deeply to parse.`

**When:** a query is answered with `GRAPHQL_PARSE_FAILED` and this message.

**Why:** graphql-js parsed the document by recursion and the call stack
overflowed, either because `maxNesting` is `false` or raised past what the
runtime parses. The stack is smaller in a Worker or under load than on Bun's
main thread, so the depth that fails varies. The overflow is refused as any
unparsable document is, never a 500.

**Fix:** a real query nests a dozen levels; look for a hostile or generated
document. If it is legitimate, keep the limit (the default is 1 000) or set
one your runtime parses:

```ts
graphql(app, { schema, maxNesting: 500 });
```

### `TypeError: graphql(app, { maxNesting }): maxNesting is the most levels of { ( [ a document may nest, a positive whole number, or false for none; got …`

**When:** declaring `graphql(app, { maxNesting })` with `0`, a negative number,
a fraction, `NaN` or a string.

**Why:** `maxNesting` is a count of nesting levels.

**Fix:** a positive whole number, or `false` for no limit.

### `200 {"errors":[{"message":"Unexpected error.", … "code":"INTERNAL_SERVER_ERROR"}}]}`

**When:** a resolver throws an `Error`, or rejects.

**Why:** Yoga masks errors by default, so a database message or a stack
never reaches a client. The original error is logged by Yoga's logger,
unless `logging` is `false`.

**Fix:** throw a `GraphQLError` for what the client should read; it passes
unmasked, with its code and status
([Errors](guide/yoga.md#errors)):

```ts
import { createGraphQLError } from 'graphql-yoga';

throw createGraphQLError('Admins only', {
	extensions: { code: 'FORBIDDEN', http: { status: 403 } },
});
```

`maskedErrors: false` shows every message, for development only.

### `413 … "code":"BODY_TOO_LARGE"` on `POST /graphql`

**When:** the body of a `POST` is larger than its limit, with a
`Content-Length` or chunked. The limit is **1 MiB** unless the `bodyLimit`
option or a `bodyLimit()` declared before `graphql(...)` gives another.

**Why:** the limit is graxia's `limits.bodyBytes`: graxia refuses a declared
size at once and counts the stream otherwise, and the answer is
`{"errors":[{"message":"The request body is too large.","extensions":{"code":"BODY_TOO_LARGE","fix":"…"}}]}`
in graxia's JSON format, whatever the app's `errors` option is, with the
headers the plugins set. Core's own `bodyLimit()` counter does not run on the
endpoint (it would make a chunked body past the limit an unreadable `400`).
Core's counter being off, the middlewares declared after `bodyLimit()` run for an oversized body before graxia answers the 413. Nothing is logged, whatever the content type.

**Fix:** a client sends less, or the endpoint takes a larger limit, for an
upload by `multipart` for example:

```ts
graphql(app, { schema, bodyLimit: 5 * 1024 * 1024 });
```

A client matches `errors[0].extensions.code`, never the message.

### `415 … "code":"UNSUPPORTED_MEDIA_TYPE"`

**When:** a `POST` whose `Content-Type` is not `application/json` (UTF-8): a
form (`application/x-www-form-urlencoded`), `application/graphql`, none at all.

**Why:** graxia reads JSON bodies only and refuses the other types before it
reads the body, whatever its size, so such a body past the limit is a 415, not
a 413.

**Fix:** send `Content-Type: application/json` with `{"query": …}`. For a file
upload, enable graxia's `uploads` and send `multipart/form-data`.

### `403 CSRF_HEADER_REQUIRED` from the test client

**When:** `graphqlClient(app, { csrfHeader: false })`, or an app whose
`csrf.requireHeader` lists a header other than `x-graphql-csrf`, answers a
`GET` with a 403.

**Why:** the client sends `x-graphql-csrf` on a `GET` by default. An app
that replaced the list does not accept it, and `false` sends none.

**Fix:** name the app's header:

```ts
graphqlClient(app, { csrfHeader: 'x-my-app' });
```

### `PersistedQueryNotFound` or `PersistedQueryOnly`

**When:** `query({ persisted: hash })` answers `PersistedQueryNotFound`
(`PERSISTED_QUERY_NOT_IN_LIST`), or a call with a document answers
`PersistedQueryOnly` (`CANNOT_SEND_PQ_ID_AND_BODY`); `PersistedQueryKeyNotFound`
when no id was found.

**Why:** the app's `usePersistedOperations` does not know the hash, refuses
every document (`allowArbitraryOperations: false`), or reads the id from an
extension other than `persistedQuery.sha256Hash` (its default, which
`persisted` sends).

**Fix:** register the hash, send no document, or send the app's own extension:
`query({ extensions: { documentId } })`.

### `405 {"error":"method_not_allowed"}` on `OPTIONS /graphql`

**When:** a browser on another origin calls the endpoint; its preflight
fails and the console reports a CORS error.

**Why:** Yoga's CORS is off, and the app answers no `OPTIONS` without a
CORS middleware.

**Fix:** `@alxia/cors`, given to `use` first, for the whole app: it answers a
preflight itself, before the router's 404 or 405 ([CORS](guide/yoga.md#cors)):

```ts
import { cors } from '@alxia/cors';

const app = alxia()
	.use(cors({ origin: 'https://app.example.com', credentials: true }))
	.plugin((app) => graphql(app, { schema }));
```

### `405 {"errors":[{"message":"Can only perform a mutation operation from a POST request."}]}`

**When:** a mutation sent as `GET /graphql?query=mutation …`. The body also
carries `"extensions":{"code":"BAD_REQUEST"}`.

**Why:** Yoga refuses mutations over `GET`, which a link or a cache could
replay.

**Fix:** send it as a `POST`:

```ts
await fetch('/graphql', {
	method: 'POST',
	headers: { 'content-type': 'application/json' },
	body: JSON.stringify({ query: 'mutation { login(name: "ada") }' }),
});
```

### `406` with an empty body

**When:** a subscription sent with `Accept: application/json`; or a
request whose `Accept` allows only `text/html` (no `*/*`, no
`application/json`), such as `curl -H 'accept: text/html'`, where no IDE
page is served — `ide: false`, or `ide: 'apollo-sandbox'` with a `?query=`
in the URL. A browser sends `*/*` too, and gets JSON there.

**Why:** a subscription is a stream of results: Yoga sends it only to a
client that accepts `text/event-stream`, and has no other representation
to offer. Likewise, a result has no HTML representation: a client asking
only for HTML, with no IDE page to serve it, gets nothing it accepts.

**Fix:** for a subscription, accept `text/event-stream`:

```ts
await fetch('/graphql', {
	method: 'POST',
	headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
	body: JSON.stringify({ query: 'subscription { countdown(from: 3) }' }),
});
```

For a client that asks only for HTML, accept `application/json` (or
`*/*`) where no IDE is served, or keep an IDE where one is wanted — see
[GraphiQL and Apollo Sandbox](guide/ide.md).

### `{"errors":[{"message":"Must provide query string."}]}`

**When:** a `GET` with no `query` parameter from a client that does not ask
for HTML — or from a browser when `ide` is `false` — or a `POST` whose JSON
body has no `query`. The body carries
`"extensions":{"code":"BAD_REQUEST"}`.

**Why:** the request reached Yoga, with nothing to run. A `GET` from a
browser gets the IDE page instead, unless `ide` is `false`; a client
asking only for HTML gets a [`406`](#406-with-an-empty-body) where no page is
served.

**Fix:** send the operation as `query`, in the body or the URL:

```ts
await app.request(`/graphql?query=${encodeURIComponent('{ me }')}`, {
	headers: { accept: 'application/json' },
});
```

### `4406 Subprotocol not acceptable`

**When:** a socket opens on an endpoint with `ws` on, then closes at once
with this code and reason.

**Why:** the client offered no subprotocol, or only one the endpoint does
not serve. `ws` serves `graphql-transport-ws`, the protocol of
`graphql-ws`; the legacy `subscriptions-transport-ws` client
offers `graphql-ws`, its own, older protocol, and a bare `new WebSocket(url)`
offers none.

**Fix:** connect with `graphql-ws`'s `createClient`, or with a client built
on it (Apollo Client's `GraphQLWsLink` from
`@apollo/client/link/subscriptions`, urql's `subscriptionExchange` given a
`graphql-ws` client). A hand-written socket names the protocol:

```ts
const socket = new WebSocket('ws://localhost:3000/graphql', 'graphql-transport-ws');
```

## Traps

### The endpoint answers without a guard declared after it

**When:** `.plugin((app) => graphql(app, { schema }))` comes before
`.use(bearer(…))` or a guarding `derive`: the endpoint answers anonymous
requests, and its resolvers read no `user`.

**Why:** a middleware applies to the routes declared after it. The endpoint
is a route, declared where `graphql` is called, so a middleware given to `use`
after it never runs for it. A schema typed from the
guarded app is refused (`missing user`); an untyped one is not.

**Fix:** declare the guard first:

```ts
const base = alxia().use(bearer({ jwt }));
const app = base.plugin((app) => graphql(app, { schema }));
```

### Every log line and span is an anonymous `POST /graphql`

**When:** `@alxia/logger` writes `POST /graphql 200` with no
`operationName`, and the span of `@alxia/telemetry` is named
`POST /graphql`.

**Why:** an operation is reported only when graxia executes it (graxia's own operation span is off, and its parse, validate and execute spans nest under `@alxia/telemetry`'s span). A request
refused before that (a syntax error, a document that fails validation) names
none; an operation over `ws: true` is a line and a span of its own, not
the upgrade's ([the WebSocket guide](guide/websockets.md#logging-and-tracing));
and a logger or a
telemetry given to `use` *after* the endpoint, or a version of
`@alxia/core` older than the one that reports (`operationOf`), never reads
it.

**Fix:** give `logger()` and `telemetry()` to `use` before `graphql()`, and
update `@alxia/core`, `@alxia/graphql`, `@alxia/logger` and
`@alxia/telemetry` together. See
[the endpoint guide](guide/endpoint.md#the-operation-in-the-log-and-the-trace).

### graxia's parse, validate or resolver spans are missing

**When:** `@alxia/telemetry` shows the operation's span but none of graxia's
`graphql.parse`, `graphql.validate` or resolver spans, or no host span is
active when the request arrives.

**Why:** `graphql()` sets graxia's `telemetry` to `{ operationSpans: false }`,
which keeps the parse, validate and execute spans but not the resolver spans
(a resolver span per field is opt-in), and they exist only under an active
span: with no `@alxia/telemetry` in front of the endpoint there is no host
span, and graxia makes its own request and operation spans instead. If you
passed `telemetry: false`, graxia makes none at all.

**Fix:** put `use(telemetry({ … }))` before `graphql()`, pass
`telemetry: { operationSpans: false, resolverSpans: true }` for resolver
spans, and leave `telemetry: false` out. See
[graxia's own spans](guide/endpoint.md#graxias-own-spans).

### The logger, CORS or secure headers miss the endpoint

**When:** `use(logger())`, `use(cors(…))` or `use(secureHeaders())` comes
after `.plugin((app) => graphql(app, { schema }))`: the endpoint is not
logged, its responses carry no CORS or security headers.

**Why:** a `use` middleware runs on the routes declared after it, and on a
request no route matches. The endpoint is declared before it.

**Fix:** give the observers to `use` first:

```ts
const app = alxia()
	.use(logger())
	.use(cors({ origin: 'https://app.example.com' }))
	.plugin((app) => graphql(app, { schema }));
```

### An anonymous request to a missing path is a 401

**When:** `use(bearer(…))` is on the app, and `GET /nope` answers
`401` rather than `404`.

**Why:** a guard given to the app's `use` runs on every request, a request
no route matches included, and answers before the 404.

**Fix:** scope the guard to what it guards, with a `group`. A path-scoped
`use('/graphql', bearer(…))` does not compile: a middleware given a path may
add nothing to the context, and `bearer` adds `user`.

```ts
const app = alxia()
	.get('/health', ({ reply }) => reply(200, 'ok'))
	.group('/api', (api) =>
		api
			.use(bearer({ jwt }))
			.plugin((app) => graphql(app, { schema })), // /api/graphql: a 401 without a token
	);
// GET /nope → 404, GET /api/nope → 404
```

### A WebSocket client cannot connect: `Expected 101 status code`

**When:** a `graphql-ws` client — Apollo Client's `GraphQLWsLink`, urql's
`subscriptionExchange`, GraphiQL with `subscriptionsProtocol: 'WS'` — opens
`ws://…/graphql`. Bun's client prints `Expected 101 status code`; a browser
reports the WebSocket connection as failed.

**Why:** `ws` is off, the default: the endpoint serves subscriptions over
server-sent events, and never upgrades to a WebSocket. With `ws` on, the
same message means the upgrade was answered otherwise: a guard's `401`, a
`500` naming [the missing peer](#alxiagraphql-graphqlapp--ws--serves-graphql-over-websocket-with-the-optional-peer-graphql-ws-which-is-not-installed-bun-add-graphql-ws),
or a socket `path` other than the one the client opens.

**Fix:** serve WebSocket too ([GraphQL over WebSocket](guide/websockets.md)):

```sh
bun add graphql-ws
```

```ts
graphql(app, { schema, ws: true });
```

Or leave `ws` off, and subscribe over SSE, with `Accept: text/event-stream`
([Subscriptions](guide/yoga.md#subscriptions)), GraphiQL's protocol left at
SSE:

```ts
graphql(app, { schema, graphiql: { subscriptionsProtocol: 'SSE' } });
```

### An idle subscription over SSE is reset after about 10 seconds

**When:** a subscription over server-sent events that has nothing to send
for a few seconds, on a real server: the client sees the connection reset at
8 to 10 seconds, before any event. A spec using `app.request` never shows it.

**Why:** Yoga pings an open stream every 12 seconds, but `Bun.serve` closes a
connection idle for `idleTimeout` seconds, 10 by default, before the first
ping. `server.timeout(request, 0)` called from a resolver does not change it
for the stream.

**Fix:** set `idleTimeout` above the ping interval in `listen`'s options:

```ts
app.listen({ port: 3000, idleTimeout: 30 });
```

The same holds behind a proxy or load balancer: its read timeout must be
longer than the ping. For a React Router app, see
[Subscriptions for a BFF](../../react-router/docs/guide/subscriptions.md#keep-the-stream-alive).

### A subscription is dropped after a while, or outlives a revoked session

**When:** an SSE subscription stays open for hours after the client stopped
reading, or keeps delivering after the viewer's session ended.

**Why:** an async iterable returned by `subscribe` has no bound of its own,
and a check done once at connection is never repeated.

**Fix:** wrap the source in `boundedStream` with `idleMs`, `totalMs` and a
`check` ([guide](guide/yoga.md#bound-a-subscription)). A stream that ends at
`idleMs` while pings still flow is expected: pings are not events of the
source.

```ts
declare const source: AsyncIterable<unknown>;
declare function check(): Promise<void>;

subscribe: () => boundedStream(source, { idleMs: 90_000, totalMs: 600_000, checkEveryMs: 30_000, check })
```

### The IDE page is blank

**When:** GraphiQL or Apollo Sandbox loads an empty page, and the browser
console reports scripts refused by the `Content-Security-Policy`.

**Why:** the endpoint sends the IDE with a policy that lets it load its
scripts from `unpkg.com` or Apollo's CDN. A middleware of the app that sets its
own `Content-Security-Policy` on every response replaces it.
`@alxia/secure-headers` does not: it keeps a policy a response already has.

**Fix:** set the app's policy only where none is set
([With `@alxia/secure-headers`](guide/ide.md#with-alxiasecure-headers)):

```ts
const defaultPolicy = defineMiddleware(async (ctx, next) =>
	withHeaders(await settle(ctx, next()), (headers) => {
		if (!headers.has('content-security-policy'))
			headers.set('content-security-policy', "default-src 'self'");
	}),
);

app.use(defaultPolicy); // before the endpoint, so it wraps it
```

### The heap grows with distinct queries

**When:** a server that receives many different large queries, such as
generated ones or ones built with inline values, holds more and more memory.

**Why:** Yoga's own parse cache keeps up to 1 024 documents, whatever their
size, for an hour. `graphql()` replaces it with a cache bounded by weight
(`parseCache`, 64 MiB by default) unless the app gives Yoga's
`parserAndValidationCache`: then that cache is the app's to bound. Giving
Yoga's `parserAndValidationCache` in any form, `{ validationCache: false }`
included, brings back Yoga's unbounded least-recently-used cache.

**Fix:** lower `parseCache.maxBytes`, send variables instead of inline
values so the documents repeat, or bound your own cache:

```ts
graphql(app, { schema, parseCache: { maxBytes: 16 * 1024 * 1024 } });
```

### GraphiQL is served in production

**When:** a browser opening the production endpoint gets GraphiQL.

**Why:** the app gives `ide: 'graphiql'`, which serves it in every mode, or
the serving app is in dev there (`NODE_ENV=development`, or
`alxia({ dev: true })`). Without `ide`, GraphiQL follows the dev switch
since 0.5; before, it was on everywhere.

**Fix:** leave `ide` out, and keep `NODE_ENV=development` out of the
deployed environment, or turn it off:

```ts
graphql(app, { schema, ide: false });
```

### GraphiQL does not open in development, or in a test

**When:** a browser's `GET` at the endpoint gets a JSON result, or
`Must provide query string.`, where GraphiQL used to open.

**Why:** without `ide`, GraphiQL is served in the serving app's dev alone:
`alxia({ dev })`, else `NODE_ENV=development`. An explicit `dev: false`
turns it off even under `NODE_ENV=development`, and `bun test` sets
`NODE_ENV=test`.

**Fix:** run the `dev` script with `NODE_ENV=development` (or give
`alxia({ dev: true })`), or give the IDE explicitly where it must open:

```ts
graphql(app, { schema, ide: 'graphiql' });
```
