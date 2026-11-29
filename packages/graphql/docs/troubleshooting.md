# Troubleshooting

Each entry is headed by the text you see: a TypeScript error, an exception
thrown when the app is built, or a response from the endpoint. Problems that
show no message, or only the browser's, are under [Traps](#traps), by
symptom. Coming from the Yoga-based releases, read
[Migrating to graxia](migrating-to-graxia.md) first.

**Install**

- [`Cannot find package '@softistx/graxia' from '…/@softistx/alxia-graphql/dist/index.js'`](#cannot-find-package-softistxgraxia-from-softistxalxia-graphqldistindexjs)

**CSRF**

- [`CSRF_HEADER_REQUIRED`](#csrf_header_required)
- [`sameOrigin` or `renderSandbox` is not exported](#sameorigin-or-rendersandbox-is-not-exported)
- [`graphql(app, { logging })`, `requestId` or `cors` throws a `TypeError`](#graphqlapp--logging--requestid-or-cors-throws-a-typeerror)

**Types**

- [`the schema's resolvers read a context the app does not build: missing …`](#the-schemas-resolvers-read-a-context-the-app-does-not-build-missing-)
- [`Property 'viewer' does not exist on type '{ readonly '~error': "GraphQLContext needs the type of an app: GraphQLContext<typeof app>"; } & GraphQLWsContext'`](#property-viewer-does-not-exist-on-type--readonly-error-graphqlcontext-needs-the-type-of-an-app-graphqlcontexttypeof-app---graphqlwscontext)
- [`Property 'viewer' does not exist on type 'CoreContext'`](#property-viewer-does-not-exist-on-type-corecontext)
- [`Property 'query' does not exist on type 'CoreContext & ServerContext<…>'`](#property-query-does-not-exist-on-type-corecontext--servercontext)
- [`Type 'true' is not assignable to type 'GraphiQLOptions | GraphiQLOptionsFactory<…> | undefined'`](#type-true-is-not-assignable-to-type-graphiqloptions--graphiqloptionsfactory--undefined)
- [`'graphqlEndpoint' does not exist in type 'GraphQLOptions<…>'`](#graphqlendpoint-does-not-exist-in-type-graphqloptions)
- [``Type '"gql"' is not assignable to type '`/${string}`'``](#type-gql-is-not-assignable-to-type-string)

**Startup**

- [`TypeError: GET /graphql is declared twice`](#typeerror-get-graphql-is-declared-twice)
- [`GraxiaConfigError: limits.bodyBytes must be a positive integer`](#graxiaconfigerror-limitsbodybytes-must-be-a-positive-integer)
- [`TypeError: graphql(app, { ws: { keepAlive: 0 } }): keepAlive is the milliseconds between pings, a positive number up to 2147483647, or false for none`](#typeerror-graphqlapp--ws--keepalive-0---keepalive-is-the-milliseconds-between-pings-a-positive-number-up-to-2147483647-or-false-for-none)

**Responses**

- [`200 {"errors":[{"message":"Unexpected error.", … "code":"INTERNAL_SERVER_ERROR"}}]}`](#200-errorsmessageunexpected-error--codeinternal_server_error)
- [`403 CSRF_HEADER_REQUIRED` from the test client](#403-csrf_header_required-from-the-test-client)
- [`PersistedQueryNotFound` or `PersistedQueryNotSupported`](#persistedquerynotfound-or-persistedquerynotsupported)
- [`405 {"error":"method_not_allowed"}` on `OPTIONS /graphql`](#405-errormethod_not_allowed-on-options-graphql)
- [`405 {"errors":[{"message":"Can only perform a mutation operation from a POST request."}]}`](#405-errorsmessagecan-only-perform-a-mutation-operation-from-a-post-request)
- [`406` with an empty body](#406-with-an-empty-body)
- [`413 … "code":"BODY_TOO_LARGE"` on `POST /graphql`](#413--codebody_too_large-on-post-graphql)
- [`415 … "code":"UNSUPPORTED_MEDIA_TYPE"`](#415--codeunsupported_media_type)
- [`Subscriptions are not supported over this transport (subscriptions.sse is false).`](#subscriptions-are-not-supported-over-this-transport-subscriptionssse-is-false)
- [`The operation was aborted.` from `graphqlExecutor`](#the-operation-was-aborted-from-graphqlexecutor)
- [`Syntax Error: Document contains more than 15000 tokens. Parsing aborted.`](#syntax-error-document-contains-more-than-15000-tokens-parsing-aborted)
- [`Syntax Error: Document is nested more than 1000 levels deep. Parsing aborted.`](#syntax-error-document-is-nested-more-than-1000-levels-deep-parsing-aborted)
- [`Syntax Error: Document is nested too deeply to parse.`](#syntax-error-document-is-nested-too-deeply-to-parse)
- [`{"errors":[{"message":"Must provide a query string."}]}`](#errorsmessagemust-provide-a-query-string)
- [A WebSocket closes with 4400 after the first message](#a-websocket-closes-with-4400-after-the-first-message)
- [`The Sec-WebSocket-Protocol header must offer "graphql-transport-ws".`](#the-sec-websocket-protocol-header-must-offer-graphql-transport-ws-400-subprotocol_required)

**Traps**

- [The endpoint answers without a guard declared after it](#the-endpoint-answers-without-a-guard-declared-after-it)
- [graxia's parse, validate or resolver spans are missing](#graxias-parse-validate-or-resolver-spans-are-missing)
- [The logger, CORS or secure headers miss the endpoint](#the-logger-cors-or-secure-headers-miss-the-endpoint)
- [An anonymous request to a missing path is a 401](#an-anonymous-request-to-a-missing-path-is-a-401)
- [A WebSocket client cannot connect: `Expected 101 status code`](#a-websocket-client-cannot-connect-expected-101-status-code)
- [Every WebSocket operation is refused by a client-header check](#every-websocket-operation-is-refused-by-a-client-header-check)
- [An idle subscription over SSE is reset after about 10 seconds](#an-idle-subscription-over-sse-is-reset-after-about-10-seconds)
- [unmet peer `@softistx/graxia` from `@softistx/graxia-graphiql`](#unmet-peer-softistxgraxia-from-softistxgraxia-graphiql)
- [The IDE page is blank](#the-ide-page-is-blank)
- [GraphiQL is served in production](#graphiql-is-served-in-production)
- [GraphiQL does not open in development, or in a test](#graphiql-does-not-open-in-development-or-in-a-test)

## Install

### `Cannot find package '@softistx/graxia' from '…/@softistx/alxia-graphql/dist/index.js'`

**When:** importing `@softistx/alxia-graphql`, before any of your code runs. The same
message names `@softistx/graxia-graphiql` or `graphql` when that one is missing; `tsc`
reports either as `TS2307: Cannot find module '@softistx/graxia'`.

**Why:** `@softistx/graxia`, `@softistx/graxia-graphiql` and `graphql` are peers: the
package declares no dependency, so the app installs them.

**Fix:**

```sh
bun add @softistx/alxia-graphql @softistx/graxia @softistx/graxia-graphiql graphql
```

`@softistx/graxia` must be 0.10 or later. After a move from Yoga,
`bun remove graphql-yoga graphql-ws` ([Migrating to graxia](migrating-to-graxia.md)).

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
`@softistx/alxia-logger`; mount `@softistx/alxia-cors` on the app before `graphql()`.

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
const schema = createSchema<GraphQLContext<typeof base>>()({ … });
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

### `Property 'viewer' does not exist on type '{ readonly '~error': "GraphQLContext needs the type of an app: GraphQLContext<typeof app>"; } & GraphQLWsContext'`

**When:** a resolver of a schema typed `createSchema<GraphQLContext<X>>()`
reads a field, and `X` is not an alxia app: a function returning one, a
schema, a route. Passed to `graphql(app, { schema })` anyway, the schema is
refused with `missing ~error`.

**Why:** `GraphQLContext` reads the context from an app's type. Given
anything else, it is this message, and holds none of the app's fields.

**Fix:** give it the app's type:

```ts
const makeApp = () => alxia().decorate({ users });
const base = makeApp();
createSchema<GraphQLContext<typeof base>>()({ … });   // not GraphQLContext<typeof makeApp>
```

### `Property 'viewer' does not exist on type 'CoreContext'`

**When:** a resolver of a schema created with `createSchema()({ … })`, no type
argument, reads what the app's middlewares add.

**Why:** an untyped schema's context is graxia's alone (`signal`). The field is there at
runtime; its type is not.

**Fix:**

```ts
const schema = createSchema<GraphQLContext<typeof base>>()({ … });
```

### `Property 'query' does not exist on type 'CoreContext & ServerContext<…>'`

**When:** a resolver reads `query`, `headers`, `cookies`, `body`, `reply` or
`redirect` from its context, as a route handler would.

**Why:** those are the route's, and mean nothing to a resolver: the request
is a GraphQL request, and a resolver answers a field, not the request.
`params` is not there either: graxia no longer spreads the request, its
params, headers or cookies into the context.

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

**When:** passing `graphqlEndpoint`, Yoga's option.

```text
error TS2353: Object literal may only specify known properties, and 'graphqlEndpoint' does not exist in type 'GraphQLOptions<…>'.
```

**Why:** the endpoint is a route of the app, and its path is joined to the
app's prefix; graxia is told the result.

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
import { defineMiddleware } from '@softistx/alxia';
import { graphql } from '@softistx/alxia-graphql';
import { base } from './context';
import { schema } from './schema';

export const app = base.fork().plugin((app) => graphql(app, { schema }));
const fakeViewer = defineMiddleware((_ctx, next) => next({ viewer: { id: 'ada' } }));
const testApp = base.fork().use(fakeViewer).plugin((app) => graphql(app, { schema }));
```

### `TypeError: graphql(app, { ws: { keepAlive: 0 } }): keepAlive is the milliseconds between pings, a positive number up to 2147483647, or false for none`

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

### `Subscriptions are not supported over this transport (subscriptions.sse is false).`

**When:** `graphqlExecutor(...)` is given a document whose operation is a
subscription; the answer is `{ errors: [{ extensions: { code:
'SUBSCRIPTION_NOT_SUPPORTED' } }] }`, graxia's refusal.

**Why:** the executor answers once, with the endpoint's JSON body. A
subscription streams.

**Fix:** serve the subscription through `graphql(app, { schema })` (SSE, or
`ws: true`), and use the executor for queries and mutations
([guide](guide/executor.md)).

### `Too many requests, try again later.` (`RATE_LIMITED`, 429)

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

### `<field> may be selected once per operation.` (`FIELD_SELECTED_ONCE`, 400)

**When:** a field declared `{ limit, single: true }` is written more than once
in the executed operation, with another response key or other arguments;
nothing is consumed. The same selection reached twice (through a fragment)
counts once.

**Fix:** select the field once per operation.

### `GraxiaConfigError: fieldRateLimit: fields must be an object with at least one field name`

**When:** `fieldRateLimit` is declared with no `fields`, or with none inside.

**Fix:** name the fields to count: `fieldRateLimit({ fields: { signIn: limit } })`.

### `GraxiaConfigError: fieldRateLimit: fields.signIn must be a limit ({ consume }) or { limit, single? }`

**When:** a field's value is neither a limit nor `{ limit, single? }`, a
`RateLimitStore` passed as it is, say. The name in the message is the field's.

**Fix:** adapt the store with `limitFromStore(store, { limit, windowMs })`, or
give an object with `consume(key, cost)`.

### `GraxiaConfigError: fieldRateLimit: ipv6Prefix must be an integer from 0 to 128`

**When:** `ipv6Prefix` is not a whole number from 0 to 128.

**Fix:** use `64` for a subscriber's network, or leave it out to count each address.

### `GraxiaConfigError: fieldRateLimit: ipv6Prefix only applies to the default key; reduce the address inside key() instead`

**When:** `fieldRateLimit` is given both `ipv6Prefix` and `key`.

**Fix:** drop one, or group the address in your own key with `ipv6Network` from `@softistx/alxia-rate-limit`.

### `GraxiaConfigError: fieldRateLimit: code must be a non-empty string`

**When:** `code` is an empty string or not a string.

**Fix:** give the `extensions.code` you want, or leave it out for `RATE_LIMITED`.

### `GraxiaConfigError: limitFromStore: limit must be an integer of 1 or more`

**When:** `limitFromStore` is given a `limit` or `windowMs` that is not a whole
number of 1 or more (the message names the one at fault).

**Fix:** give whole numbers of 1 or more.

### `GraxiaConfigError: limitFromStore: no policy; pass { limit, windowMs } or give the store a policy`

**When:** the store has no `policy` and `limitFromStore` was not given both
`limit` and `windowMs`.

**Fix:** pass `{ limit, windowMs }`, or use a store that carries its policy.

### `GraxiaConfigError: limitFromStore: limit 5 differs from the store policy's limit 3`

**When:** the numbers given disagree with the store's own `policy` (`limit` or
`windowMs`, the message names it and both values).

**Fix:** leave the policy out for a store that has one, or give the same numbers.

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
message.

**Why:** a document may hold 15 000 tokens by default (`limits.tokens`),
so that no request makes the server parse and keep an unbounded one. A
generated query or a screen with many inlined fragments can pass it; a
client that worked before is refused.

**Fix:** raise the limit to what your largest real query needs, or turn it
off. Persisted operations keep clients from sending large documents at all
([Persisted operations](guide/production.md#persisted-operations-briefly)):

```ts
graphql(app, { schema, limits: { tokens: 30_000 } }); // or false
```

### `Syntax Error: Document is nested more than 1000 levels deep. Parsing aborted.`

**When:** a query is answered with `GRAPHQL_PARSE_FAILED` (400 under
`application/graphql-response+json`, 200 under `application/json`) and this
message. A document that overflowed the stack anyway has
[its own entry](#syntax-error-document-is-nested-too-deeply-to-parse).

**Why:** a document may nest 1 000 levels of `{`, `(` and `[` by default
(`limits.nesting`). graphql-js parses by recursion and overflows the stack a few
thousand levels down, under `limits.tokens`; without the limit that was a 500
`Unexpected error.`, logged. A real query nests a dozen levels, so this is
a hostile or generated document.

**Fix:** if a generated query really nests deeper, raise the limit, within
what your runtime's stack parses (several thousand levels: about 10 000 on
Bun's main thread, fewer in a Worker), or turn it off:

```ts
graphql(app, { schema, limits: { nesting: 2_000 } }); // or false
```

### `Syntax Error: Document is nested too deeply to parse.`

**When:** a query is answered with `GRAPHQL_PARSE_FAILED` and this message.

**Why:** graphql-js parsed the document by recursion and the call stack
overflowed, either because `limits.nesting` is `false` or raised past what the
runtime parses. The stack is smaller in a Worker or under load than on Bun's
main thread, so the depth that fails varies. The overflow is refused as any
unparsable document is, never a 500.

**Fix:** a real query nests a dozen levels; look for a hostile or generated
document. If it is legitimate, keep the limit (the default is 1 000) or set
one your runtime parses:

```ts
graphql(app, { schema, limits: { nesting: 500 } });
```

### `200 {"errors":[{"message":"Unexpected error.", … "code":"INTERNAL_SERVER_ERROR"}}]}`

**When:** a resolver throws an `Error`, or rejects.

**Why:** graxia masks errors by default, so a database message or a stack
never reaches a client. The error carries a correlation id in
`extensions.reference`; the original goes to `onUnexpected` (`console.error`
by default, off in production).

**Fix:** throw `exposedError(code, message)` for what the client should read; it passes
unmasked, with its code
([Errors](guide/plugins.md#errors)):

```ts
import { exposedError } from '@softistx/graxia';

throw exposedError('FORBIDDEN', 'Admins only');
```

`maskErrors: false` (or the deprecated `maskedErrors`) shows every message, for development only.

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

### `PersistedQueryNotFound` or `PersistedQueryNotSupported`

**When:** a request that sends a persisted-query hash is answered
`PersistedQueryNotFound` (`PERSISTED_QUERY_NOT_FOUND`: the hash is unknown and
no query text came with it) or `PersistedQueryNotSupported`
(`PERSISTED_QUERY_NOT_SUPPORTED`: `trustedDocuments.apq` is off). Related
refusals on the same path: `provided sha does not match query`
(`PROVIDED_SHA_DOESNT_MATCH`), `Persisted document <id> not found.` for a
`documentId` the manifest lacks (`PERSISTED_QUERY_NOT_FOUND`) and, in `strict`
mode, `Only persisted documents are allowed.` (`PERSISTED_QUERY_ONLY`) for a
plain document.

**Why:** graxia's `trustedDocuments` does not know the hash, and has no
automatic persisted queries to learn it from.

**Fix:** send the request again with the query text beside the hash (when
`apq` is on, the server stores it), put the document in the trusted manifest
and send its `documentId`, or turn `apq` on. For a plain document in `strict`
mode, send a `documentId`, or set `trustedDocuments.mode` to `"mixed"`.

### `405 {"error":"method_not_allowed"}` on `OPTIONS /graphql`

**When:** a browser on another origin calls the endpoint; its preflight
fails and the console reports a CORS error.

**Why:** graxia has no CORS, and the app answers no `OPTIONS` without a
CORS middleware.

**Fix:** `@softistx/alxia-cors`, given to `use` first, for the whole app: it answers a
preflight itself, before the router's 404 or 405 ([CORS](guide/plugins.md#cors)):

```ts
import { cors } from '@softistx/alxia-cors';

const app = alxia()
	.use(cors({ origin: 'https://app.example.com', credentials: true }))
	.plugin((app) => graphql(app, { schema }));
```

### `405 {"errors":[{"message":"Can only perform a mutation operation from a POST request."}]}`

**When:** a mutation sent as `GET /graphql?query=mutation …`. The body also
carries `"extensions":{"code":"METHOD_NOT_ALLOWED"}`.

**Why:** graxia refuses mutations over `GET` (`METHOD_NOT_ALLOWED`), which a link or a cache could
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

**Why:** a subscription is a stream of results: graxia sends it only to a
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

### `{"errors":[{"message":"Must provide a query string."}]}`

**When:** a `GET` with no `query` parameter from a client that does not ask
for HTML — or from a browser when `ide` is `false` — or a `POST` whose JSON
body has no `query`. The body carries
`"extensions":{"code":"QUERY_REQUIRED"}` (400).

**Why:** the request reached graxia, with nothing to run. A `GET` from a
browser gets the IDE page instead, unless `ide` is `false`; a client
asking only for HTML gets a [`406`](#406-with-an-empty-body) where no page is
served.

**Fix:** send the operation as `query`, in the body or the URL:

```ts
await app.request(`/graphql?query=${encodeURIComponent('{ me }')}`, {
	headers: { accept: 'application/json' },
});
```

### A WebSocket closes with 4400 after the first message

**When:** a client sends `connection_init` or any message as a **binary** frame
(a `Uint8Array`, a `Blob`); the socket closes at once with code `4400`.

**Why:** graxia refuses binary frames: `graphql-transport-ws` messages are JSON
text. Yoga's `graphql-ws` decoded a binary frame; graxia does not.

**Fix:** send the message as a text frame: `socket.send(JSON.stringify(message))`.
`graphql-ws`'s `createClient` already does.

### `The Sec-WebSocket-Protocol header must offer "graphql-transport-ws".` (400, `SUBPROTOCOL_REQUIRED`)

**When:** a socket opens on an endpoint with `ws` on and the upgrade is
refused with a plain HTTP `400` and this code, before any socket exists.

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

**When:** `@softistx/alxia-logger` writes `POST /graphql 200` with no
`operationName`, and the span of `@softistx/alxia-telemetry` is named
`POST /graphql`.

**Why:** an operation is reported only when graxia executes it (graxia's own operation span is off, and its parse, validate and execute spans nest under `@softistx/alxia-telemetry`'s span). A request
refused before that (a syntax error, a document that fails validation) names
none; an operation over `ws: true` is a line and a span of its own, not
the upgrade's ([the WebSocket guide](guide/websockets.md#logging-and-tracing));
and a logger or a
telemetry given to `use` *after* the endpoint, or a version of
`@softistx/alxia` older than the one that reports (`operationOf`), never reads
it.

**Fix:** give `logger()` and `telemetry()` to `use` before `graphql()`, and
update `@softistx/alxia`, `@softistx/alxia-graphql`, `@softistx/alxia-logger` and
`@softistx/alxia-telemetry` together. See
[the endpoint guide](guide/endpoint.md#the-operation-in-the-log-and-the-trace).

### graxia's parse, validate or resolver spans are missing

**When:** `@softistx/alxia-telemetry` shows the operation's span but none of graxia's
`graphql.parse`, `graphql.validate` or resolver spans, or no host span is
active when the request arrives.

**Why:** `graphql()` sets graxia's `telemetry` to `{ operationSpans: false }`,
which keeps the parse, validate and execute spans but not the resolver spans
(a resolver span per field is opt-in), and they exist only under an active
span: with no `@softistx/alxia-telemetry` in front of the endpoint there is no host
span, and graxia makes its own request and operation spans instead. If you
passed `telemetry: false`, graxia makes none at all.

**Fix:** put `use(telemetry({ … }))` before `graphql()`, pass
`telemetry: { resolverSpans: true }` for resolver spans (the
`operationSpans: false` default stays under an object you pass; set
`operationSpans: true` yourself to bring graxia's operation span back), and
leave `telemetry: false` out. See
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
`500` naming a missing `ws` runtime,
or a socket `path` other than the one the client opens.

**Fix:** serve WebSocket too ([GraphQL over WebSocket](guide/websockets.md)):

```ts
graphql(app, { schema, ws: true });
```

Or leave `ws` off, and subscribe over SSE, with `Accept: text/event-stream`
([Subscriptions](guide/plugins.md#subscriptions)), GraphiQL's protocol left at
SSE:

```ts
graphql(app, { schema, graphiql: { subscriptionsProtocol: 'SSE' } });
```

### Every WebSocket operation is refused by a client-header check

**When:** an `onParams` plugin refuses a request without a client header
(`x-client`, an API key), HTTP works, and every operation over the WebSocket is
refused although the connection is acknowledged.

**Why:** `onParams` runs for each WebSocket operation too, and a browser's
upgrade request carries no custom header.

**Fix:** skip the socket operations with `connectionParams`, which `onParams`
receives only for an operation over a WebSocket (needs `@softistx/graxia` 0.14 or later).
Authenticate the socket in the `context` option instead: read
`init.connectionParams` and throw when it is missing or wrong.

```ts
// file: src/require-client-header.ts
import { definePlugin } from '@softistx/graxia';

export const requireClientHeader = definePlugin()({
	name: 'require-client-header',
	onParams: ({ request, connectionParams, respond }) => {
		if (connectionParams) return; // a socket operation
		if (!request.headers.get('x-client'))
			respond(new Response('Missing x-client', { status: 400 }));
	},
});
```

Never test the `Upgrade` header to tell a socket from HTTP: over HTTP it can be forged.
A socket opened with no payload is not skipped either: refuse it in the
`context` option (`if (!connectionParams) throw …`) or with an upgrade guard
([upgrade middlewares](guide/websockets.md#the-upgrade-runs-the-apps-middlewares)).

### An idle subscription over SSE is reset after about 10 seconds

**When:** a subscription over server-sent events that has nothing to send
for a few seconds, on a real server: the client sees the connection reset at
8 to 10 seconds, before any event. A spec using `app.request` never shows it.

**Why:** graxia pings an open stream every 12 seconds, but `Bun.serve` closes a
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
`check` ([guide](guide/plugins.md#bound-a-subscription)). A stream that ends at
`idleMs` while pings still flow is expected: pings are not events of the
source.

```ts
declare const source: AsyncIterable<unknown>;
declare function check(): Promise<void>;

subscribe: () => boundedStream(source, { idleMs: 90_000, totalMs: 600_000, checkEveryMs: 30_000, check })
```

### unmet peer `@softistx/graxia` from `@softistx/graxia-graphiql`

**When:** `bun install` warns that `@softistx/graxia-graphiql` wants a `@softistx/graxia`
other than the one installed, or the install holds two copies of core.

**Why:** each `@softistx/graxia-graphiql` release peers on exactly one core minor
(0.4 on core 0.18 or 0.19, 0.5 on core 0.20; under the former `@graxia/*` names, 0.2.4 on core 0.10 up
to 0.2.8 on 0.14).

**Fix:** install the graphiql that matches your core, for example
`bun add @softistx/graxia-graphiql@^0.5.0` with `@softistx/graxia` 0.20 (or `^0.4.0` with 0.18 or 0.19).

### The IDE page is blank

**When:** GraphiQL or Apollo Sandbox loads an empty page, and the browser
console reports scripts refused by the `Content-Security-Policy`.

**Why:** the endpoint sends the IDE with a policy that lets it load its own
files (GraphiQL serves them itself). A middleware of the app that sets its
own `Content-Security-Policy` on every response replaces it.
`@softistx/alxia-secure-headers` does not: it keeps a policy a response already has.
With `@softistx/graxia-graphiql` 0.5, a policy of your own that replaces it must
allow `worker-src 'self'`, or the editors lose completion and validation.

**Fix:** set the app's policy only where none is set
([With `@softistx/alxia-secure-headers`](guide/ide.md#with-softistxalxia-secure-headers)):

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

**Why:** graxia keeps parsed documents in a cache bounded by the number of
entries (`caches.parse.max`, 1 024 by default) and their age (`ttlMs`), not by
their size: a few thousand distinct large documents hold a lot of memory.

**Fix:** lower `caches.parse.max`, send variables instead of inline values so
the documents repeat, or turn the cache off:

```ts
graphql(app, { schema, caches: { parse: { max: 256, ttlMs: 10 * 60_000 } } }); // or caches: false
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
`Must provide a query string.`, where GraphiQL used to open.

**Why:** without `ide`, GraphiQL is served in the serving app's dev alone:
`alxia({ dev })`, else `NODE_ENV=development`. An explicit `dev: false`
turns it off even under `NODE_ENV=development`, and `bun test` sets
`NODE_ENV=test`.

**Fix:** run the `dev` script with `NODE_ENV=development` (or give
`alxia({ dev: true })`), or give the IDE explicitly where it must open:

```ts
graphql(app, { schema, ide: 'graphiql' });
```
