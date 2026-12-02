# GraphQL over WebSocket

This page covers `ws`: serving the endpoint over WebSocket too, with the
[`graphql-transport-ws`](https://github.com/enisdenjo/graphql-ws/blob/master/PROTOCOL.md)
protocol of [`graphql-ws`](https://the-guild.dev/graphql/ws) — the default
of Apollo Client's `GraphQLWsLink` and urql's `subscriptionExchange` — beside
the HTTP endpoint and its server-sent events.

```sh
bun add graphql-ws
```

```ts
import { alxia } from '@softistx/alxia';
import { graphql } from '@softistx/alxia-graphql';
import { createSchema } from '@softistx/graxia';

const schema = createSchema()({
	typeDefs: /* GraphQL */ `
		type Query { hello: String! }
		type Subscription { countdown(from: Int!): Int! }
	`,
	resolvers: {
		Query: { hello: () => 'world' },
		Subscription: {
			countdown: {
				async *subscribe(_, { from }: { from: number }) {
					for (let n = from; n >= 0; n--) yield { countdown: n };
				},
			},
		},
	},
});

const app = alxia().plugin((app) => graphql(app, { schema, ws: true }));
app.listen(3000); // http://localhost:3000/graphql and ws://localhost:3000/graphql
```

`graphql-ws` is an optional peer: an app that leaves `ws` off never loads
it. Server-sent events stay served at the same path either way, so a client
of each kind works against one deployment.

## `ws`

| `ws` | |
| --- | --- |
| `false`, or none (default) | subscriptions over server-sent events alone: a WebSocket client gets no `101` |
| `true` | a socket route at the endpoint's `path`, under the app's prefix |
| `{ path?, keepAlive? }` | the same, with these options |

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `path` | `` `/${string}` `` | the endpoint's `path` | where a client opens its socket, under the app's prefix |
| `keepAlive` | `number \| false` | `12_000` | milliseconds between the WebSocket pings the server sends each socket, so a proxy does not close an idle subscription; `false` for none. Anything but a finite positive number throws where `graphql()` is declared |

```ts no-check
graphql(app, { schema, ws: { path: '/graphql/ws', keepAlive: 30_000 } });
```

A socket at a path of its own runs the endpoint's graxia instance: its plugins are
set up once, for both. Queries, mutations and subscriptions all run over a
socket. The socket
route shows in the route table `listen` prints in dev, as `WS /graphql`.

## The upgrade runs the app's middlewares

The socket is a route of `@softistx/alxia` ([WebSockets](../../../core/docs/guide/websockets.md)):
the upgrade request runs every middleware given to `use` before
`graphql()`, every `derive` and `decorate`, then opens. A guard refuses the
socket with its own answer — a `401` — and the client never connects; what
the middlewares add is in every resolver's context, typed as over HTTP:

```ts
import { alxia, defineMiddleware } from '@softistx/alxia';
import { type GraphQLContext, graphql } from '@softistx/alxia-graphql';
import { createSchema } from '@softistx/graxia';

// A browser cannot set a header on a WebSocket: the token comes in the URL
// or a cookie there. A server-side client can send `authorization`.
const viewer = defineMiddleware(({ url, reply }, next) => {
	const token = url.searchParams.get('token');
	return token === null ? reply(401, { error: 'unauthorized' as const }) : next({ viewer: token });
});

const base = alxia().use(viewer);

const schema = createSchema<GraphQLContext<typeof base>>()({
	typeDefs: /* GraphQL */ `
		type Query { me: String! }
		type Subscription { countdown(from: Int!): Int! }
	`,
	resolvers: {
		Query: { me: (_, __, { viewer }) => viewer }, // over HTTP and over the socket
		Subscription: {
			countdown: {
				async *subscribe(_, { from }: { from: number }) {
					for (let n = from; n >= 0; n--) yield { countdown: n };
				},
			},
		},
	},
});

export const app = base.plugin((app) => graphql(app, { schema, ws: true }));
```

The upgrade names `graphql-transport-ws` in its `101` when the client
offers it; a client that offers only another subprotocol is refused before
the upgrade with an HTTP `400` and `SUBPROTOCOL_REQUIRED`
([Troubleshooting](../troubleshooting.md#the-sec-websocket-protocol-header-must-offer-graphql-transport-ws-400-subprotocol_required)).

## The context of an operation over the socket

Each operation runs through graxia, as over HTTP: its plugins
apply — masked errors, depth limits — and its
`context` option is called. The context holds:

- what the upgrade's middlewares added, `set` and `ip` included;
- `params`: the operation's `query`, `variables`, `operationName`;
- `request`: the upgrade's URL and headers, as a `POST` — to graxia an
  operation over the socket is one, so a mutation runs — its `signal`
  aborted when the socket closes;
- `connectionParams`: what the client sent when it connected
  (`connectionParams` of `createClient`), `undefined` over HTTP.

```ts
import type { GraphQLContext } from '@softistx/alxia-graphql';
import { createSchema } from '@softistx/graxia';
import type { app } from './app';

const schema = createSchema<GraphQLContext<typeof app>>()({
	typeDefs: /* GraphQL */ 'type Query { device: String }',
	resolvers: {
		Query: {
			device: (_, __, { connectionParams }) => String(connectionParams?.['device'] ?? 'unknown'),
		},
	},
});
```

- `socket` (a `GraphQLWsSocket`): `{ close(code?, reason?) }`, the connection's own socket. It is how a plugin closes a
  connection after `connection_init` (a token that expired, a disabled user); it does nothing
  before the socket opens or once it is closed. It is also on the plugins' `serverContext` at
  `onConnect`. `@softistx/alxia-clavix`'s `socket()` plugin uses it.

`connectionParams` is `Readonly<Record<string, unknown>>`: parse it
before you trust it. A header the upgrade's middlewares set with
`set.headers` is sent with the `101`; set during an operation, it goes
nowhere.

**Client-header checks.** A plugin's `onParams` also runs for each socket
operation, and a browser's upgrade request carries no custom header: skip those
operations with `if (connectionParams) return`, never with the `Upgrade` header.
See [the troubleshooting entry](../troubleshooting.md#every-websocket-operation-is-refused-by-a-client-header-check).

## Logging and tracing

The upgrade is answered before the first operation runs, so its request
cannot name one. Each operation on the socket is told to the observers
around the upgrade instead, from its `subscribe` message to its end — a
query's or a mutation's result sent, a subscription completed, stopped by
its client or cut by the socket's close — with its type, its name and
whether it was answered with errors. Give `logger()` and `telemetry()` to
`use` before `graphql()`, as over HTTP; nothing else to set:

```ts
const app = alxia()
	.use(logger())
	.use(telemetry({ service: 'notes' }))
	.plugin((app) => graphql(app, { schema, ws: true }));
```

- `@softistx/alxia-logger` writes the upgrade's line, then one line per operation,
  carrying the upgrade's `requestId`, its `duration` and `outcome`: `ok`,
  or `errors` (a `warn`):

  ```json
  {"level":"info","requestId":"7f3c…","message":"GET /graphql 200","status":200}
  {"level":"info","requestId":"7f3c…","message":"query GetNotes","duration":2.4,"outcome":"ok","operationName":"GetNotes","operationType":"query"}
  ```

- `@softistx/alxia-telemetry` gives the upgrade a span that ends with its answer,
  and each operation a span of its own, a child of the upgrade's:
  `subscription OnNote`, with `graphql.operation.name` and
  `graphql.operation.type`, an error when answered with errors. No span
  lasts as long as the socket.
- Under `@defer` and `@stream` over a socket, an operation lasts until its
  last payload (`hasNext: false`), not its first, and ends with errors when a
  deferred fragment or a streamed item failed. It ends once, with the outcome
  so far, when its client leaves.
- An error is an operation answered with errors: a resolver that threw
  (in `errors[]`), a document that does not validate, a subscription that
  failed. A message that does not parse names no operation, and is not
  told.
- graxia makes no operation span of its own (`telemetry: { operationSpans:
  false }`), so an operation is one span, `@softistx/alxia-telemetry`'s, with graxia's
  parse, validate and execute spans under the upgrade's span; pass `telemetry`
  to `graphql()` to change that.
- Without either observer, nothing is told, and the operations run as
  they do.

`graphql()` tells them with core's `startOperation`, from a graxia plugin on
`onExecute` and `onSubscribe` (a query or mutation ends with its result, an
`@defer`/`@stream` one with its last payload, a
subscription when its `signal` aborts), and they subscribe
during the upgrade with `onOperation`: no package imports another
([core's plugin guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/writing-a-plugin.md)).

## Errors

An error stays GraphQL's. A resolver's arrives in a `next` message with
`errors[]` — masked to `Unexpected error.` unless `maskedErrors` says
otherwise — and the subscription goes on or completes as over HTTP. A
query that does not parse or validate is answered with an `error`
message, the protocol's, and the socket stays open. `maxTokens` applies to
each operation: a `subscribe` message holding a longer document gets that
`error`, `Document contains more than 15000 tokens`. `maxNesting` applies to
each `subscribe` operation the same way: a document nested deeper gets an
`error` message carrying `GRAPHQL_PARSE_FAILED`, the socket stays open and
nothing is logged.

`bodyLimit` does not reach the socket: a `subscribe` message is bounded by
Bun's `maxPayloadLength` (16 MiB by default), not by the 1 MiB a `POST` body
may hold. The parse cache and `maxTokens` still apply to its document, but
`maxTokens` does not count comments: a large comment-only message still
costs its parse, and only `maxPayloadLength` bounds it. A
configurable limit for WebSocket messages is on the
[roadmap](../roadmap.md).

## Shutdown

On `SIGTERM`, `SIGINT` or `stop()`, `/ready` turns 503 and every socket is
closed with `1001 going away`: each subscription on it completes, its
resolver's iterator returned, so the drain does not wait for it. A
`graphql-ws` client retries on `1001`, by default, and reaches another
instance.

## Clients

`graphql-ws`'s own client, in Bun or a browser:

```ts no-check
import { createClient } from 'graphql-ws';

const client = createClient({
	url: 'wss://api.example.com/graphql?token=…',
	connectionParams: { device: 'web' },
});

for await (const result of client.iterate({ query: 'subscription { countdown(from: 3) }' })) {
	console.log(result); // { data: { countdown: 3 } }, …
}
```

Apollo Client: subscriptions over the socket, the rest over HTTP.

```ts no-check
import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { getMainDefinition } from '@apollo/client/utilities';
import { createClient } from 'graphql-ws';

const ws = new GraphQLWsLink(createClient({ url: 'wss://api.example.com/graphql' }));
const http = new HttpLink({ uri: 'https://api.example.com/graphql' });

const client = new ApolloClient({
	cache: new InMemoryCache(),
	link: ApolloLink.split(({ query }) => {
		const definition = getMainDefinition(query);
		return definition.kind === 'OperationDefinition' && definition.operation === 'subscription';
	}, ws, http),
});
```

urql:

```ts no-check
import { Client, cacheExchange, fetchExchange, subscriptionExchange } from 'urql';
import { createClient } from 'graphql-ws';

const ws = createClient({ url: 'wss://api.example.com/graphql' });

const client = new Client({
	url: 'https://api.example.com/graphql',
	exchanges: [
		cacheExchange,
		fetchExchange,
		subscriptionExchange({
			forwardSubscription: (request) => ({
				subscribe: (sink) => ({ unsubscribe: ws.subscribe({ ...request, query: request.query ?? '' }, sink) }),
			}),
		}),
	],
});
```

GraphiQL can subscribe over the socket too: `graphiql: {
subscriptionsProtocol: 'WS' }`.

## Testing it

A socket needs a server: `listen({ port: 0 })`, then `graphql-ws`'s client
with Bun's `WebSocket`. Here `app` is the guarded one
[above](#the-upgrade-runs-the-apps-middlewares), its token in the URL.

```ts no-check
import { afterAll, expect, test } from 'bun:test';
import { createClient } from 'graphql-ws';
import { app } from './app';

const server = app.listen({ port: 0, signals: false });
afterAll(() => app.stop(true));

test('a subscription over the socket', async () => {
	const url = new URL('/graphql?token=ada', server.url);
	url.protocol = 'ws:';
	const client = createClient({ url: url.href, webSocketImpl: WebSocket, retryAttempts: 0 });
	const results = [];
	for await (const result of client.iterate({ query: 'subscription { countdown(from: 1) }' })) {
		results.push(result);
	}
	expect(results).toEqual([{ data: { countdown: 1 } }, { data: { countdown: 0 } }]);
	await client.dispose();
});
```

## See also

- [Plugins and options](plugins.md#subscriptions): subscriptions over
  server-sent events, `createPubSub`.
- [Mounting the endpoint](endpoint.md#errors-health-and-shutdown): the
  drain, health probes.
- [`@softistx/alxia`'s WebSockets](../../../core/docs/guide/websockets.md):
  socket routes, the upgrade.
