# Graxia's plugins and options

This page covers what passes through to graxia (`@softistx/graxia`): its plugins
and Envelop's, error masking, batching, subscriptions over server-sent events
(and over WebSocket with [`ws`](websockets.md)), and how CORS and
compression meet the endpoint.

```ts
import { alxia } from '@softistx/alxia';
import { graphql } from '@softistx/alxia-graphql';
import { createSchema } from '@softistx/graxia';

const schema = createSchema()({
	typeDefs: /* GraphQL */ `type Query { hello: String! }`,
	resolvers: { Query: { hello: () => 'world' } },
});

const app = alxia().plugin((app) =>
	graphql(app, {
		schema,
		batching: { limit: 5 },
	}),
);
```

## What passes through

`GraphQLOptions` is graxia's `GraxiaOptions`, minus the keys the package owns
or maps:

| graxia's option | Here |
| --- | --- |
| `path` | set from `path` and the app's prefix ([Mounting the endpoint](endpoint.md#where-it-is-served)) |
| `plugins` | yours, plus the package's own: the IDE ([GraphiQL and Apollo Sandbox](ide.md)) and the reporter that names the operation for `@softistx/alxia-logger` and `@softistx/alxia-telemetry` |
| `limits` | `bodyBytes` is set from `bodyLimit`; `tokens` and `nesting` may also come from the deprecated `maxTokens` and `maxNesting` ([Cap what a request costs](production.md#cap-what-a-request-costs)) |
| `caches` | `parse` may also come from the deprecated `parseCache` |
| `subscriptions` | set from `ws`: server-sent events always, WebSocket when `ws` is on ([GraphQL over WebSocket](websockets.md)) |
| `schema` | required, and checked against the app's context ([The typed context](context.md)) |
| `telemetry` | `operationSpans: false`, so an operation is one span, the one `@softistx/alxia-telemetry` makes |

Everything else (`context`, `maskErrors`, `batching`, `csrf`, `trustedDocuments`,
`uploads`…) goes to `createGraxia` as it is, with graxia's defaults. Its
reference is [graxia's documentation](https://github.com/softistx/graxia/tree/develop/packages/core/docs).

Some of Yoga's options no longer exist and are refused where `graphql()` is
declared, with the fix in the message: `logging`, `requestId`, `cors` and
`sameOrigin`. See [Migrating to graxia](../migrating-to-graxia.md).

## Plugins

`plugins` takes graxia's plugins, in the order they run
([graxia's plugin guide](https://github.com/softistx/graxia/blob/develop/packages/core/docs/guide/plugins.md)).
An Envelop plugin goes through `fromEnvelop` from `@softistx/graxia-envelop`, which is not a peer: install `@softistx/graxia-envelop` yourself to use Envelop plugins.

```sh
bun add @softistx/graxia-envelop @envelop/depth-limit
```

```ts
import { useDepthLimit } from '@envelop/depth-limit';
import { fromEnvelop } from '@softistx/graxia-envelop';

graphql(app, {
	schema,
	plugins: [fromEnvelop([useDepthLimit({ maxDepth: 8 })])],
});
```

A plugin of your own is an object with a `name` and the hooks it needs,
typed by `definePlugin`:

```ts
import { definePlugin } from '@softistx/graxia';

const slowOperations = definePlugin({
	name: 'slow-operations',
	onExecute: ({ args }) => {
		const started = performance.now();
		return () => {
			const ms = performance.now() - started;
			if (ms > 500) console.warn(`slow operation ${args.operationName ?? 'anonymous'}: ${ms}ms`);
		};
	},
});

graphql(app, { schema, plugins: [slowOperations] });
```

Two plugins with the same `name` throw a `GraxiaConfigError` where
`graphql()` is declared. A plugin that adds to the context (`onContext`
returns the added fields) is the way to give a resolver a value, and what it adds is part of the context the schema is checked against (a `plugins` array literal is read as a tuple, so each plugin's added fields count); for one that
depends on the request alone, the `context` option does the same
([The typed context](context.md#the-context-option)).

Graxia's plugins run inside the route, after the app's middlewares: a plugin
sees only requests the middlewares let through, and its `serverContext` holds
what they added.

## Errors

graxia masks errors by default (`maskErrors: true`; the deprecated
`maskedErrors: false` is the same as `maskErrors: false`): an `Error` thrown
by a resolver reaches the client as `Unexpected error.`, with a correlation
id in `extensions.reference`, and its message — a connection string, a
stack — stays on the server.

```text
200 {"errors":[{"message":"Unexpected error.","path":["crash"],"extensions":{"code":"INTERNAL_SERVER_ERROR","reference":"…"}}],"data":{"crash":null}}
```

An error meant for the client is made with `exposedError(code, message)`
from `@softistx/graxia`, which carries a stable `code` and an optional `fix`:

```ts
import { exposedError } from '@softistx/graxia';

const resolvers = {
	Query: {
		admin: (_: unknown, __: unknown, { viewer }: GraphQLContext<typeof base>) => {
			if (viewer !== 'admin')
				throw exposedError('FORBIDDEN', 'Admins only', { fix: 'Sign in as an admin.' });
			return 'welcome';
		},
	},
};
```

```text
200 {"errors":[{"message":"Admins only","path":["admin"],"extensions":{"code":"FORBIDDEN","fix":"Sign in as an admin."}}],"data":{"admin":null}}
```

A `GraphQLError` of your own with no `originalError` is exposed as it is.
Yoga's `http: { status }` extension is not read: a resolver's error is
answered with the operation's status (200 under `application/json`).
`maskErrors: false` sends every message as it is: for development only.
A resolver's error is graxia's to answer; it never reaches a try/catch
middleware before the endpoint, which sees only what fails around it — a
middleware that throws, say.

## Batching

`batching` lets a client send an array of operations in one `POST`, and
get an array of results:

```ts
graphql(app, { schema, batching: { limit: 5 } });
```

```text
POST [{"query":"{ admin }"},{"query":"{ __typename }"}]
200  [{"data":{"admin":"welcome"}},{"data":{"__typename":"Query"}}]
```

`batching: true` allows 10 operations. Without it, a batch is refused with
`400 BATCHING_DISABLED`; one over the limit is `BATCH_TOO_LARGE`. A batch is
one request, so one log line and one span: `@softistx/alxia-logger` writes
`operationType: 'batch'` and every name, `operationName: 'GetNotes,AddNote'`,
and `@softistx/alxia-telemetry` names the span `batch GetNotes,AddNote`
([endpoint guide](endpoint.md#the-operation-in-the-log-and-the-trace)).

## Subscriptions

Subscriptions are served over server-sent events: a
`POST` (or `GET`) with `Accept: text/event-stream` gets a stream of results.
A resolver's `subscribe` is an async iterable — an `async *` generator, or
graxia's `createPubSub`:

```ts
import { createPubSub, createSchema } from '@softistx/graxia';

const pubsub = createPubSub<{ message: [payload: { text: string }] }>();

const schema = createSchema()({
	typeDefs: /* GraphQL */ `
		type Query { ok: Boolean }
		type Mutation { send(text: String!): Boolean! }
		type Subscription { message: String!, countdown(from: Int!): Int! }
	`,
	resolvers: {
		Mutation: {
			send: (_, { text }: { text: string }) => {
				pubsub.publish('message', { text });
				return true;
			},
		},
		Subscription: {
			message: {
				subscribe: () => pubsub.subscribe('message'),
				resolve: (payload: { text: string }) => payload.text,
			},
			countdown: {
				async *subscribe(_, { from }: { from: number }) {
					for (let n = from; n >= 0; n--) yield { countdown: n };
				},
			},
		},
	},
});
```

```sh
curl -N localhost:3000/graphql -H 'content-type: application/json' -H 'accept: text/event-stream' \
  -H 'x-graphql-csrf: 1' \
  -d '{"query":"subscription { countdown(from: 2) }"}'
# event: next
# data: {"data":{"countdown":2}}
# …
```

A subscription asked for with `Accept: application/json` is refused with an
error (400 under `application/graphql-response+json`, 200 under
`application/json`): there is no stream to send it on. A client that speaks WebSocket —
`graphql-ws`, Apollo Client's `GraphQLWsLink`, urql's `subscriptionExchange` —
needs `ws: true` ([GraphQL over WebSocket](websockets.md)); server-sent events
stay served beside it. `createPubSub` lives in one process; across several,
give it an event target backed by a broker, as
[graxia's PubSub guide](https://github.com/softistx/graxia/blob/develop/packages/core/docs/guide/pubsub.md)
describes.

`@softistx/alxia-compress` leaves a `text/event-stream` alone by default, so results
are sent as they are produced. A `compressible` that lets event streams in
still sends each result at once: a streamed body is flushed as it comes.

### Bound a subscription

A long-lived stream should not outlive its welcome: a client that went quiet,
a session that was revoked, a reader nobody releases. `boundedStream` wraps
the source of a `subscribe` and declares the limits:

```ts
import { boundedStream } from '@softistx/alxia-graphql';

declare function subscribeToTopic(topicId: string): AsyncIterable<unknown>;
declare function toGraphQLError(e: unknown): Error;

const resolvers = {
	Subscription: {
		events: {
			subscribe: (_: unknown, args: { topicId: string }, ctx: { assertSession(): Promise<void> }) =>
				boundedStream(subscribeToTopic(args.topicId), {
					idleMs: 90_000, // ends after 90 s without an event
					totalMs: 10 * 60_000, // and 10 minutes after it began
					checkEveryMs: 30_000, // re-checks the session, also while idle
					checkDebounceMs: 1_000, // and before an event if the last check is 1 s old
					check: () => ctx.assertSession(), // throws to refuse
					mapError: (error) => toGraphQLError(error), // optional
				}),
			resolve: (event: unknown) => event,
		},
	},
};
```

- It ends **cleanly** (the client sees a complete stream, and reconnects if it
  wants more) on the idle bound, on the total bound and when the source ends.
- `check` runs every `checkEveryMs`, also while no event comes, and before an
  event is yielded when the last check is at least `checkDebounceMs` old
  (default `0`: every event). When it throws, or when the source itself
  throws, the stream throws `mapError(error)` (the error itself by default)
  and ends.
- The source's `return()` is called at once when the consumer leaves (the
  client disconnected) and on any end, even while a read is pending, so a
  pub/sub reader is released. Pass `signal` (an `AbortSignal`) to end it on an
  abort too.
- `source` is any `AsyncIterable` or `AsyncIterator`. No timer is left behind
  once the stream has ended.

graxia's keep-alive comments are not events of the source, so they do not reset
`idleMs`.

### Keep an idle subscription open

graxia sends a keep-alive comment on an open stream every 12 seconds
(`subscriptions.sse.keepAliveMs`). `Bun.serve`
closes a connection that has been idle for `idleTimeout` seconds, 10 by
default, so on a real server a subscription that has nothing to send is reset
at about 8 to 10 seconds, before the first ping. `app.request(…)` in a spec
goes through no socket and never shows it. Give `listen` an `idleTimeout`
above the ping interval:

```ts
app.listen({ port: 3000, idleTimeout: 30 }); // seconds, longer than the 12 s ping
```

Calling `server.timeout(request, 0)` from a resolver does not lift it for the
stream (`context.timeout(0)` is not verified for streams either: keep `idleTimeout`). Behind a proxy or load balancer, its own read timeout must be longer
than 12 seconds too. See
[the troubleshooting entry](../troubleshooting.md#an-idle-subscription-over-sse-is-reset-after-about-10-seconds).

## CORS

graxia has no CORS of its own: the endpoint is a route of the app,
and `@softistx/alxia-cors` answers for the whole app, preflights included.

```ts
import { alxia } from '@softistx/alxia';
import { cors } from '@softistx/alxia-cors';
import { graphql } from '@softistx/alxia-graphql';

const app = alxia()
	.use(cors({ origin: 'https://app.example.com', credentials: true }))
	.plugin((app) => graphql(app, { schema }));
// OPTIONS /graphql → 204, Access-Control-Allow-Origin: https://app.example.com
```

Without it, a browser's preflight `OPTIONS /graphql` is a
`405 {"error":"method_not_allowed"}`, and the browser blocks the call.
A `cors` option is refused where `graphql()` is declared.

## See also

- [Mounting the endpoint](endpoint.md): what the endpoint answers.
- [The typed context](context.md): the `context` option.
- [Harden it for production](production.md): depth limits, introspection off, a body limit, CSRF and persisted operations, run.
- [Migrating to graxia](../migrating-to-graxia.md): what changed from Yoga.
- [Troubleshooting](../troubleshooting.md): `Unexpected error.`, the `405`.
