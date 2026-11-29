# Migrating to graxia

`@softistx/alxia-graphql` used to mount GraphQL Yoga. It now runs on
[graxia](https://github.com/softistx/graxia) (`@softistx/graxia`): the same
`graphql(app, options)` call and the same typed context, on a different
engine. This is a **breaking** release (a `0.x` minor, so `^0.16` does not take it). Plan it as a migration, not a bump: the
checklist at the end is the order to follow.

## Why

graxia is built for graphql 17 and for a host that owns `Bun.serve`: it ships
the limits, the caches, the refusal codes, the CSRF check, server-sent events
and WebSocket itself, so the endpoint no longer depends on Yoga, on the Envelop
core or on `graphql-ws`. Plugins, errors and the context's shape are graxia's.

## graphql 17 first

graphql 16 is no longer supported: move to `graphql@^17.1.0` (and any tool that
pins 16: codegen, a validation-rule package) before anything else.

```sh
bun add graphql@^17.1.0
```

## Peers

| Before | After |
| --- | --- |
| `graphql-yoga` | `@softistx/graxia` `^0.18.0 \|\| ^0.19.0 \|\| ^0.20.0` (0.10 sets the HTTP status from errors again) |
| `graphql-ws` (for `ws`) | nothing: graxia speaks `graphql-transport-ws` |
| bundled GraphiQL of Yoga | `@softistx/graxia-graphiql` `^0.4.0 \|\| ^0.5.0` (required) |
| Envelop plugins | not a peer: install `@softistx/graxia-envelop` yourself to use Envelop plugins |

`@softistx/graxia-graphiql` peers on exactly one core minor, so install the one that matches:

| `@softistx/graxia` | `@softistx/graxia-graphiql` |
| --- | --- |
| 0.18, 0.19 | 0.4 |
| 0.20 | 0.5 |

Before the move to the `@softistx` scope, the packages were `@graxia/core` and `@graxia/graphiql`:
core 0.10 to 0.14 paired with graphiql 0.2.4 to 0.2.8 (one graphiql patch per core minor).

```sh
bun remove graphql-yoga graphql-ws
bun add @softistx/graxia @softistx/graxia-graphiql graphql
```

## Schema and context

`createSchema` comes from `@softistx/graxia` and is **curried**: the type argument
goes on the first call, the schema on the second.

```ts
// file: src/schema.ts
import { alxia } from '@softistx/alxia';
import type { GraphQLContext } from '@softistx/alxia-graphql';
import { createSchema } from '@softistx/graxia';

const base = alxia().decorate({ greeting: 'hello' });

// Before: createSchema<GraphQLContext<typeof base>>({ typeDefs, resolvers })
export const schema = createSchema<GraphQLContext<typeof base>>()({
	typeDefs: /* GraphQL */ `type Query { hello: String! }`,
	resolvers: { Query: { hello: (_, __, { greeting }) => greeting } },
});
```

`resolvers` takes one map or an array of maps, as Yoga's `resolvers: [a, b]`
did: graxia merges them per type and field, and each map stays checked, so no
cast is needed. A field defined twice **throws** a `GraxiaConfigError` naming
`Type.field` at schema build: the order of the maps never decides a conflict
(Yoga's tools let the last one win). `freshPerMutation` takes the same array
and returns an array, each map wrapped on its own.

`createSchema` also adds the `@cost` and `@listSize` directives (for the
operation cost) and, unless `incremental: false`, `@defer` and `@stream` to the
schema (a directive the SDL already declares is kept). A `schema.graphql`
printed from the Yoga schema, or a snapshot of it, no longer matches: print it
again from the new schema and commit the result.

A schema that graphql's own `graphql()` or `execute()` also runs (a second
endpoint, a script, a spec that skips graxia) needs `incremental: false`.
On a schema that declares `@defer` and `@stream`, graphql's `graphql()` and
`execute()` throw "The provided schema unexpectedly contains experimental
directives (@defer or @stream)…", so every spec that runs that schema fails
at once. With `incremental: false` that schema serves no `@defer` or
`@stream`. See graxia's [schema guide](https://github.com/softistx/graxia/blob/develop/packages/core/docs/guide/schema.md).

```ts
// file: src/schema-maps.ts
import { createSchema } from '@softistx/graxia';

export const schema = createSchema()({
	typeDefs: /* GraphQL */ `type Query { a: String b: String }`,
	resolvers: [{ Query: { a: () => 'A' } }, { Query: { b: () => 'B' } }],
});
```

What a resolver reads changes:

- `GraphQLContext` is graxia's `CoreContext` (`signal`, the request's abort
  signal), the app's context, the WebSocket's `connectionParams`, and the
  `context` option's values. Yoga's `request`, `params` and the headers it
  spread into the context are gone: read what the app needs from a middleware
  and the app's context.
- The `context` option now receives graxia's `{ request, serverContext, signal }`,
  and the app's own values live in `serverContext`. Annotate it, since an
  unannotated argument does not infer:

```ts
// file: src/schema-context.ts
import { alxia } from '@softistx/alxia';
import type { ServerContext } from '@softistx/alxia-graphql';
import { graphql } from '@softistx/alxia-graphql';
import { createSchema } from '@softistx/graxia';

const base = alxia().decorate({ name: 'ada' });
const schema = createSchema()({
	typeDefs: /* GraphQL */ `type Query { hello: String! }`,
	resolvers: { Query: { hello: () => 'world' } },
});

export const app = base.plugin((app) =>
	graphql(app, {
		schema,
		// Before: context: ({ name }) => ({ shout: name.toUpperCase() })
		context: ({ serverContext }: { serverContext: ServerContext<(typeof base)['~context']> }) => ({
			shout: serverContext.name.toUpperCase(),
		}),
	}),
);
```

See [The typed context](guide/context.md).

## Plugins

Yoga plugins no longer run. Write a graxia plugin with `definePlugin`
(`onContext`, `onParse`, `onValidate` with `addRule`, `onExecute`,
`onResultChunk`…), and wrap an Envelop plugin with `fromEnvelop`:

```ts
// file: src/plugins.ts
import { fromEnvelop } from '@softistx/graxia-envelop';
import { useDepthLimit } from '@envelop/depth-limit';

// Before: plugins: [useDepthLimit({ maxDepth: 8 })]
export const plugins = [fromEnvelop([useDepthLimit({ maxDepth: 8 })])];
```

**Janus.** `useJanus()` was a Yoga plugin. Use `@softistx/janus-graphql`
`^0.37.0` (or later) and its `/graxia` entry, `janusGraxia(options)`, in `plugins`.
`fromEnvelop` refuses the old plugin at boot, since it relies on Yoga's
`onResponse` hook; wrapping it is not a way around. If the app renames error
codes with `mapCode`, pass the same `mapCode` to `janusGraxia` and
`janusGraxiaMaskError`: from 0.37.0 `janusGraxia` maps the codes of every
result (janus denials, already-coded errors, each subscription event and
`@defer` payload), and `janusGraxiaMaskError` those of the errors graxia masks.
See janus-graphql's
[graxia guide](https://github.com/softistx/nxgt-janus/blob/develop/packages/janus-graphql/docs/guide/graxia.md).

```diff
-import { useJanus } from '@softistx/janus-graphql';
+import { janusGraxia } from '@softistx/janus-graphql/graxia';
-plugins: [useJanus(options)],
+plugins: [janusGraxia(options)],
```

Many Yoga plugins have a graxia option now: depth, aliases and cost limits
(`limits`), persisted operations (`trustedDocuments`), response masking
(`maskErrors`), CORS stays in `@softistx/alxia-cors`. See
[Plugins and options](guide/plugins.md).

## Traps in graxia plugins

- **Refuse with `respond`, never `throw`.** In `onRequest` and `onParams`,
  `respond(new Response(null, { status: 401 }))` answers; a `throw` is an
  unexpected failure and answers 500. `onResponse` has no `respond`: it
  replaces the response with `setResponse`.
- **`respond` stops the plugins after it.** Once a plugin answers with
  `respond`, the later plugins' hooks of that stage do not run. Put the plugins
  that only add headers or record something before the ones that may refuse.
- **Per-operation checks go in `onParams`.** `onRequest` runs for every
  request that reaches the endpoint, the GraphiQL page's `GET` included, so a
  check there blocks the IDE too.
- **An after-hook's `result` can be `undefined`.** The function an `onExecute`
  hook returns receives `{ result, setResult }` with `result` typed
  `ExecutionOutput | undefined`: test it before reading it.
- **`exactOptionalPropertyTypes` and `ResponseInit`.** `headers: undefined` is
  refused, so build the init conditionally:

```ts
// file: src/refuse.ts
export const refuse = (headers?: Headers): Response =>
	new Response(null, { status: 401, ...(headers ? { headers } : {}) });
```

- **`setResult` in the after-hook of `onValidate` is refused.** An Envelop
  plugin (through `@softistx/graxia-envelop`) that calls `setResult` there gets a
  `GraxiaConfigError`, by design. Call `setResult` in `onValidate` itself, or
  add validation rules (`addValidationRule`, or `setValidationFn` to wrap the rules) instead of rewriting the
  result afterwards. See `@softistx/graxia-envelop`'s
  [troubleshooting](https://github.com/softistx/graxia/blob/develop/packages/envelop/docs/troubleshooting.md)
  ("calls setResult in the after-hook of onValidate…") and the hook table of
  its [Envelop guide](https://github.com/softistx/graxia/blob/develop/packages/envelop/docs/guide/envelop.md).
- **Variable-coercion errors carry `extensions.code: 'BAD_USER_INPUT'`**
  from graxia. Errors graphql raises before any field runs (a bad
  variable, an unknown operation name) are stamped with it when they have no
  code of their own. App code or specs that reshape those errors into a code of
  their own, or assert the old absence of a code, must accept `BAD_USER_INPUT`.
- **graxia's operation limits are on by default.** `limits` caps `depth` (12),
  `aliases` (30), `directives` (50), `rootFields` (20) and `cost` (5 000). An
  app that already has its own depth, alias, root-field or cost rules (or specs
  that probe their thresholds) turns graxia's off, or aligns the two:

```ts
// file: src/limits.ts
import type { OperationLimits } from '@softistx/graxia';

// Turn off what the app's own rules already enforce…
export const off: OperationLimits = {
	depth: false,
	aliases: false,
	rootFields: false,
	directives: false,
	cost: false,
};

// …or keep graxia's and align the numbers.
export const aligned: OperationLimits = { depth: 8, cost: { max: 2_000 } };
// Pass one of them as `createGraxia({ …, limits: off })`.
```

- **A hard-coded `status: 400` on validation refusals is redundant under
  `application/graphql-response+json`.** graxia honours
  `extensions.http.status`, and a validation failure already answers 400 for a
  client that accepts `application/graphql-response+json`; for plain
  `application/json` the unchanged default is 200. Keep an explicit status only
  to force a code for plain JSON clients, and set it as
  `extensions: { http: { status: 400 } }` on the error rather than in a layer
  around the server.

## Options

| Option | Now |
| --- | --- |
| `maxTokens`, `maxNesting` | `limits: { tokens, nesting }`; the old names still work, marked `@deprecated`, and are removed in the next minor. A bad value is no longer rejected at declaration. |
| `parseCache` | `caches: { parse: { maxBytes, max, ttlMs } }` or `caches: false`; the old name still maps (`maxBytes`, `max`, `ttl`). |
| `maskedErrors` | `maskErrors` (the old name still maps, deprecated). Masking is on by default. |
| `bodyLimit` | still `bodyLimit`, graxia's `limits.bodyBytes`; `0` or a fraction is a `GraxiaConfigError`, also when it comes from an earlier `bodyLimit()` of the app. |
| `batching` | `batching: true` is 10 operations, or `{ limit }`. |
| `graphqlEndpoint` | `path`, as before. |
| `logging`, `requestId`, `cors` | removed, they throw a `TypeError` naming the fix: `onUnexpected` and `@softistx/alxia-logger`, graxia's own `x-request-id`, `@softistx/alxia-cors`. |
| `sameOrigin()`, `renderSandbox` | removed with no shim: `csrf: { sameOrigin: true }` and `ide: 'apollo-sandbox'`. |
| `fieldRateLimit`, `limitFromStore` | unchanged names, now graxia plugins. |

## CSRF and client headers

graxia's CSRF check is **on by default**. A `GET`, or a `POST` that is not
`application/json`, is answered `403 CSRF_HEADER_REQUIRED` unless it carries one
of `x-graphql-csrf`, `graphql-require-preflight`, `apollo-require-preflight` or
`x-apollo-operation-name`. A JSON `POST` passes. Apollo Client and urql send
`x-apollo-operation-name` or can be given a header; a hand-written `GET` client
needs `x-graphql-csrf: 1`. `csrf: { sameOrigin: true }` adds a check of the
`Origin`; `csrf: false` turns it all off.

## WebSocket

`ws: true` (or `{ path?, keepAlive? }`) is unchanged, and graxia serves
`graphql-transport-ws` itself: remove `graphql-ws` from the server's
dependencies (clients keep theirs). Subscriptions are also served over
server-sent events by default, with a keep-alive every 12 seconds. A client
that offers no subprotocol now gets an HTTP 400 at the upgrade. See
[GraphQL over WebSocket](guide/websockets.md). Two more differences:

- `ws: { keepAlive: 0 }` now throws a `TypeError`: write `keepAlive: false` for
  no pings ([troubleshooting](troubleshooting.md#typeerror-graphqlapp--ws--keepalive-0---keepalive-is-the-milliseconds-between-pings-a-positive-number-up-to-2147483647-or-false-for-none)).
- A binary frame is refused: the socket closes with `4400`, so send text
  frames ([troubleshooting](troubleshooting.md#a-websocket-closes-with-4400-after-the-first-message)).
- A subscription sent as a plain JSON `POST` (no `Accept: text/event-stream`)
  is refused with a `SUBSCRIPTION_NOT_SUPPORTED` error whose message names the
  transports that are on. Clients must send `Accept: text/event-stream` or use
  the WebSocket.

### `connectionParams` and client-header checks

The payload of `connection_init` is read in the `context` option as
`init.connectionParams` (`@softistx/graxia` 0.14 types it: no cast; `undefined` over
HTTP and SSE, and for a socket opened without a payload):

```ts
// file: src/schema-connection-params.ts
import { alxia } from '@softistx/alxia';
import { graphql } from '@softistx/alxia-graphql';
import { createSchema } from '@softistx/graxia';

const schema = createSchema()({
	typeDefs: /* GraphQL */ `type Query { hello: String! }`,
	resolvers: { Query: { hello: () => 'world' } },
});

export const app = alxia().plugin((app) =>
	graphql(app, {
		schema,
		context: ({ connectionParams, request }) => ({
			token:
				typeof connectionParams?.['token'] === 'string'
					? connectionParams['token']
					: (request.headers.get('authorization') ?? undefined),
		}),
	}),
);
```

The trap: a plugin's `onParams` hook also runs for every WebSocket operation,
and a browser's upgrade request carries no custom header, so a client-header
check there refuses every socket operation. Skip the socket operations with
`if (connectionParams) return`, which `onParams` receives only for an operation
over a WebSocket. Never test the `Upgrade` header: over HTTP it can be forged.
See graxia's [WebSocket guide](https://github.com/softistx/graxia/blob/develop/packages/core/docs/guide/websocket.md#header-checks-in-onparams)
and the [troubleshooting entry](troubleshooting.md#every-websocket-operation-is-refused-by-a-client-header-check).

## IDE

GraphiQL comes from `@softistx/graxia-graphiql`, a required peer; `ide`, `graphiql` and
`sandbox` keep their names, and `ide: 'apollo-sandbox'` replaces
`renderSandbox`. See [GraphiQL and Apollo Sandbox](guide/ide.md).

## Errors and refusal codes

- Errors are always masked. Throw `exposedError(code, message)` from
  `@softistx/graxia` (or a `GraphQLError`) for what a client may read.
- `extensions.http.status` and `extensions.http.headers` on an error set the
  HTTP response again, as under Yoga (`@softistx/graxia` 0.10, graxia#147), for a
  single operation answered as plain JSON. The first event of a subscription
  refused before its stream opens honours it too, from `@softistx/graxia` 0.11.0:
  the answer is an event-stream response carrying the status and headers;
  `spec: true` drops the status there, as in Yoga. `errorHttp: false` turns it off:
  the media type decides and `extensions` are untouched. The app's layers still
  answer an auth error before.
- Server code reading `error.extensions['http']` needs index access once
  Yoga's `http` augmentation is gone (with `noPropertyAccessFromIndexSignature`).

```ts
// file: src/error-http.ts
import { type ErrorHttp, exposedError } from '@softistx/graxia';

export const taken = () =>
	exposedError('CONFLICT', 'Email taken.', {
		extensions: { http: { status: 409 } satisfies ErrorHttp },
	}); // HTTP 409; http is stripped from the response
```
- A refusal has a code: `BODY_TOO_LARGE` (413), `UNSUPPORTED_MEDIA_TYPE` (415),
  `QUERY_REQUIRED` (400), `METHOD_NOT_ALLOWED` (405, a mutation over `GET`),
  `NOT_ACCEPTABLE` (406), `CSRF_HEADER_REQUIRED` (403). Yoga's `BAD_REQUEST`
  and its messages are gone: match the code, never the message. The type is
  `GraxiaErrorCode`.

See [Troubleshooting](troubleshooting.md).

## Executor and the test client

`graphqlExecutor(options)` and `graphqlClient(app)` keep their signatures. The
executor runs the same graxia as the route, with the CSRF check off (there is
no browser request to forge); a subscription is still answered
`SUBSCRIPTION_NOT_SUPPORTED` ([troubleshooting](troubleshooting.md#subscriptions-are-not-supported-over-this-transport-subscriptionssse-is-false)). A call whose `signal` is aborted does not reject:
it resolves to `{ errors: [{ message: 'The operation was aborted.', extensions: { code: 'OPERATION_ABORTED' } }] }`
with no `data` ([troubleshooting](troubleshooting.md#the-operation-was-aborted-from-graphqlexecutor)). See [Running operations in process](guide/executor.md)
and [Testing the endpoint](guide/testing.md). The executor holds a graxia instance: `await executor.dispose()` when done.

## What stays the same

`graphql(app, options)` and its place in the chain, `path` under the app's
prefix, `GraphQLContext<typeof app>`, `oncePerRequest`, `freshPerMutation`,
`boundedStream`, `fieldRateLimit`, `health()` probes and the graceful shutdown,
`bodyLimit` and its 1 MiB default, and the telemetry through
`@softistx/alxia-telemetry`.

## Checklist

1. Move to `graphql@^17.1.0`.
2. Swap the peers: remove `graphql-yoga` and `graphql-ws`, add `@softistx/graxia`,
   `@softistx/graxia-graphiql`; add `@softistx/graxia-envelop` only to use Envelop plugins.
3. Import `createSchema` from `@softistx/graxia` and curry it: `createSchema<Ctx>()({ … })`;
   pass several resolver maps as an array, not a cast; print `schema.graphql`
   again (graxia adds `@cost`, `@listSize` and, unless `incremental: false`,
   `@defer`, `@stream`); build with `incremental: false` a schema that
   graphql's plain `graphql()` or `execute()` also runs.
4. Annotate the `context` option's argument with `ServerContext`, and read the
   app's values from `serverContext`.
5. Rewrite each Yoga plugin (`definePlugin`) or wrap it (`fromEnvelop`), the
   plugins that only add headers before the ones that `respond`.
6. Rename `maxTokens`, `maxNesting`, `parseCache` and `maskedErrors` to
   `limits`, `caches` and `maskErrors`.
7. Replace `sameOrigin()`, `renderSandbox`, `logging`, `requestId` and `cors`.
8. Send a CSRF header from every client that uses `GET` or a non-JSON `POST`.
9. Match refusals by their code, not by Yoga's messages.
10. Write `ws: { keepAlive: false }` instead of `keepAlive: 0`, send text frames
    over WebSocket, send subscriptions with `Accept: text/event-stream` (or over
    WebSocket), and read `OPERATION_ABORTED` from an aborted executor call.
11. Call `await executor.dispose()` when a `graphqlExecutor` is done (a spec's
    `afterAll`, a job's shutdown).
12. Replace `setResult` in an `onValidate` after-hook, accept
    `extensions.code: 'BAD_USER_INPUT'` on variable errors, turn off or align
    graxia's default `limits` with the app's own, and drop a redundant
    hard-coded `status: 400`.
13. Run the app's specs, then `graphqlClient` against a few refusals (an
    oversized body, a mutation over `GET`, a missing header).
