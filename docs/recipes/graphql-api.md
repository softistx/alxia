# A GraphQL API

**The problem.** You want a GraphQL API that is a citizen of the app, not a
sidecar: the schema is the contract, the resolvers are typed from it, the
signed-in user is in every resolver's context, subscriptions stream, the IDE
is there in development and gone in production, and the process drains
cleanly when it is stopped, with the same tests, middlewares, probes and
Dockerfile as any alxia app.

In alxia the GraphQL endpoint is a route. [`@softistx/alxia-graphql`](../../packages/graphql)
mounts [graxia](https://github.com/softistx/graxia/tree/develop/packages/core#readme)
(`@softistx/graxia`, on graphql 17) at `/graphql`, **behind the app's
middlewares**, and a resolver reads what they added, typed. graxia's plugins
and options are yours whole, and Envelop's plugins run through `fromEnvelop`
from `@softistx/graxia-envelop`.

`bunx @softistx/alxia-create my-graph --template graphql` writes the project below,
with a development token in place of a JWT. This recipe goes on to the
production parts: a real token, authorisation, the drain and the probes.

```sh
bun add @softistx/alxia @softistx/alxia-graphql @softistx/alxia-jwt @softistx/alxia-logger @softistx/graxia @softistx/graxia-graphiql graphql
bun add -d @graphql-codegen/cli @graphql-codegen/typescript @graphql-codegen/typescript-resolvers typescript
```

## 1. The schema is the contract

```graphql
# file: schema.graphql
type Query {
  "The signed-in user, or null with no valid token."
  me: User
  notes: [Note!]!
}

type Mutation {
  "Needs a token."
  addNote(text: String!): Note!
  "The author's, or an admin's."
  deleteNote(id: ID!): Boolean!
}

type Subscription {
  "Each note added, as it is added, over server-sent events."
  noteAdded: Note!
}

type User {
  id: ID!
  name: String!
}

type Note {
  id: ID!
  text: String!
  author: User!
}
```

`bun run generate` writes `src/generated/resolvers.ts` from it: the schema's
types and `Resolvers`, whose context is the app's own. A field the schema
lacks, or a return its type refuses, is a compile error. `mappers` says that
a `Note` resolver returns the record the store holds, whose `author` the
`Note.author` resolver then loads.

```ts
// file: codegen.ts
import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
	schema: 'schema.graphql',
	generates: {
		'src/generated/resolvers.ts': {
			plugins: ['typescript', 'typescript-resolvers'],
			config: {
				contextType: '../context#Context',
				mappers: { Note: '../store#NoteRecord' },
				useTypeImports: true,
				useIndexSignature: true,
			},
		},
	},
};

export default config;
```

```ts
// file: src/graphql.d.ts
// `import typeDefs from '../schema.graphql' with { type: 'text' }`: Bun reads
// the file as text, and `bun run build` puts it in dist/server.js.
declare module '*.graphql' {
	const source: string;
	export default source;
}
```

## 2. The viewer: a middleware every resolver reads

Authentication is a middleware, as everywhere in alxia. This one **refuses
nothing**: a query may be anonymous, so `viewer` is the user or `null`, and a
resolver that needs a user says so. To refuse every anonymous request instead,
give the endpoint `@softistx/alxia-jwt`'s `bearer()`: a 401 before GraphQL runs
(see [the layers of an auth error](#auth-errors-in-three-layers)).

```ts
// file: src/store.ts
import { createPubSub } from '@softistx/graxia';

export interface UserRecord {
	id: string;
	name: string;
	role: 'admin' | 'user';
}

export interface NoteRecord {
	id: string;
	text: string;
	authorId: string;
}

// An in-memory store, for the example: swap it for your database.
export const db = {
	users: new Map<string, UserRecord>([
		['1', { id: '1', name: 'Ada', role: 'admin' }],
		['2', { id: '2', name: 'Grace', role: 'user' }],
	]),
	notes: [] as NoteRecord[],
};

// What a subscription streams: a mutation publishes, `noteAdded` subscribes.
// One process only: across several, back it with a broker.
export const pubsub = createPubSub<{ noteAdded: [NoteRecord] }>();

// How many times the store was asked for users: a stand-in for a database's
// query log. `findUsers` is one query however many ids it is given.
export const queries = { users: 0 };

// The batch behind `loaders.user` ([section 4](#4-batching-with-dataloader-n1)):
// one `WHERE id IN (...)` in a database. It answers each id in order, an
// Error for one that is missing.
export async function findUsers(ids: readonly string[]): Promise<(UserRecord | Error)[]> {
	queries.users += 1;
	return ids.map((id) => db.users.get(id) ?? new Error(`No user ${id}`));
}
```

```ts
// file: src/jwt.ts
import { createJwt } from '@softistx/alxia-jwt';

export const jwt = createJwt({
	secret: Bun.env['JWT_SECRET'] ?? 'a-development-secret-of-32-bytes-or-more',
	expiresIn: 3600,
});
```

```ts
// file: src/context.ts
import { alxia, defineMiddleware, forwardedIp, health } from '@softistx/alxia';
import type { GraphQLContext } from '@softistx/alxia-graphql';
import { jwt } from './jwt';
import type { Loaders } from './loaders';
import { db } from './store';

// The user the bearer token names, or null: a bad token is anonymous here,
// and the resolvers decide. `viewer` is typed in every resolver.
const viewerOf = defineMiddleware(async ({ request }, next) => {
	const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
	const verified = token === undefined ? undefined : await jwt.verify(token);
	const viewer = verified?.ok && verified.claims.sub ? db.users.get(verified.claims.sub) : undefined;
	return next({ viewer: viewer ?? null });
});

// How many proxies sit in front of the app (`PROXY_HOPS=1` behind one load
// balancer, 0 for none). With some, the client's address is the one they
// append to `X-Forwarded-For` ([section 7](#7-harden-it-for-production)).
const hops = Number(Bun.env['PROXY_HOPS'] ?? 0);
if (!Number.isInteger(hops) || hops < 0) throw new Error('PROXY_HOPS is a number of proxies: 0 or more');

// The base: what every resolver reads. The probes come first, so they run
// no middleware and need no token; then `db` and `viewer` for the rest. Each
// app builds on `base.fork()`, its own copy: the app, a second entry point
// and a spec ([section 7](#7-harden-it-for-production)) share the base, and
// none declares on it.
export const base = alxia({ errors: 'problem', ...(hops > 0 && { ip: forwardedIp({ trusted: hops }) }) })
	.plugin(health())
	.decorate({ db })
	.use(viewerOf);

// A resolver's context: graxia's (`signal`), the base's (`db`, `viewer`) and the
// per-request `loaders` that `src/app.ts`'s `context` option builds
// ([section 4](#4-batching-with-dataloader-n1)). The generated `Resolvers`
// takes it (codegen.ts: `contextType`).
export type Context = GraphQLContext<typeof base, { loaders: Loaders }>;
```

## 3. Typed resolvers

```ts
// file: src/resolvers.ts
import { GraphQLError } from 'graphql';
import type { Context } from './context';
import type { Resolvers } from './generated/resolvers';
import { type NoteRecord, pubsub } from './store';

// A GraphQLError reaches the client as it is, with its code; any other
// Error is masked as "Unexpected error.", its message kept on the server.
function signedIn({ viewer }: Context) {
	if (viewer === null) {
		throw new GraphQLError('Sign in to do this', { extensions: { code: 'UNAUTHENTICATED' } });
	}
	return viewer;
}

export const resolvers: Resolvers = {
	Query: {
		me: (_, __, { viewer }) => viewer,
		notes: (_, __, { db }) => db.notes,
	},
	Mutation: {
		addNote: (_, { text }, context) => {
			const viewer = signedIn(context);
			const note = { id: String(context.db.notes.length + 1), text, authorId: viewer.id };
			context.db.notes.push(note);
			pubsub.publish('noteAdded', note);
			return note;
		},
		deleteNote: (_, { id }, context) => {
			const viewer = signedIn(context);
			const index = context.db.notes.findIndex((note) => note.id === id);
			const note = context.db.notes[index];
			if (note === undefined) return false;
			if (note.authorId !== viewer.id && viewer.role !== 'admin') {
				throw new GraphQLError('Only the author or an admin deletes a note', {
					extensions: { code: 'FORBIDDEN' },
				});
			}
			context.db.notes.splice(index, 1);
			return true;
		},
	},
	Subscription: {
		noteAdded: {
			subscribe: () => pubsub.subscribe('noteAdded'),
			resolve: (note: NoteRecord) => note,
		},
	},
	Note: {
		// The notes of one query load their authors in one batch: see section 4.
		author: (note, _, { loaders }) => loaders.user.load(note.authorId),
	},
};
```

`createSchema<Context>()` from `@softistx/graxia` takes the context type, then
the schema text and the resolvers. A schema
whose resolvers read a context the app does not build does not compile, so
renaming `viewer` in the middleware finds every resolver that read it.

```ts
// file: src/schema.ts
import { createSchema } from '@softistx/graxia';
import typeDefs from '../schema.graphql' with { type: 'text' };
import type { Context } from './context';
import { resolvers } from './resolvers';

export const schema = createSchema<Context>()({ typeDefs, resolvers });
```

## 4. Batching with DataLoader (N+1)

`Note.author` runs once per note. Resolved with `db.users.get` that is cheap,
but with a database it is one query per note: a list of 50 notes makes 51
queries, the N+1 problem. [DataLoader](https://github.com/graphql/dataloader)
collects the `load(id)` calls made in the same tick of a request and calls
your function once with all the ids.

```sh
bun add dataloader
```

```ts
// file: src/loaders.ts
import DataLoader from 'dataloader';
import { findUsers } from './store';

// The loaders of ONE request: `context` in src/app.ts calls this per request.
export function createLoaders() {
	return { user: new DataLoader(findUsers) };
}

export type Loaders = ReturnType<typeof createLoaders>;
```

**Build the loaders per request, in the `context` option.** The option runs
for each request and what it returns is merged into the context, typed
through `GraphQLContext`'s second argument (`Context` in section 2), so
`loaders.user.load` is typed in every resolver. Do not make the loaders
module-level or `decorate` them on the app:

- A DataLoader **caches** every key it has loaded. One shared by all requests
  keeps a user's data for the life of the process: it serves a stale record
  after an update, grows without bound, and, for a loader that reads with the
  viewer's permissions, hands one user's data to the next. A loader per
  request caches only within that request, where one viewer sees one
  consistent snapshot.
- Its batching window is a tick of the event loop; the loaders of one
  request need no coordination with another's.

## 5. Mount it, with the IDE and the drain

```ts
// file: src/app.ts
import { graphql } from '@softistx/alxia-graphql';
import { logger } from '@softistx/alxia-logger';
import { base } from './context';
import { createLoaders } from './loaders';
import { schema } from './schema';

// GET and POST /graphql, behind the base's middlewares. Subscriptions are
// served over server-sent events. GraphiQL answers a browser's GET in the
// app's dev alone (NODE_ENV=development, the dev script's); deployed, none.
// A GET needs the `x-graphql-csrf` header (CSRF prevention is on).
// `logger()` goes first: one line per request, naming the operation.
export const app = base.fork().use(logger()).plugin((app) =>
	graphql(app, {
		schema,
		// The loaders, anew for each request: never share their cache.
		context: () => ({ loaders: createLoaders() }),
	}),
);
```

```ts
// file: src/server.ts
import { app } from './app';

// listen handles SIGINT and SIGTERM. On either: /ready answers 503, the
// queries and mutations in flight are answered, the subscriptions end (their
// clients reconnect to another instance), then the process exits.
app.listen({ port: Number(Bun.env['PORT'] ?? 3000), shutdownTimeout: 10_000 });
```

- **GraphiQL** answers a `GET` from a browser at `/graphql` in dev
  (`NODE_ENV=development`), and nowhere else unless `ide: 'graphiql'` says
  so. Use `ide: 'apollo-sandbox'` for Apollo's explorer. Either gets a
  `Content-Security-Policy` that lets it load, which `@softistx/alxia-secure-headers`
  keeps ([the IDE guide](../../packages/graphql/docs/guide/ide.md)).
- **The drain.** A subscription is a long response, and would hold the
  shutdown until `shutdownTimeout`: alxia ends it as soon as the shutdown
  starts. `GET /health` stays 200, so the platform does not restart the
  process; `GET /ready` turns 503 so it stops sending traffic
  ([Health and graceful shutdown](health-and-shutdown.md)).

### See which operation ran

Every GraphQL call is a `POST /graphql`, so a log of the route alone cannot
tell `GetNotes` from `AddNote`. `graphql()` tells the observers around it
the operation it executes, and they read it with no import of one another:
`logger()`, above, adds `operationName` and `operationType` to the request's
line, and `telemetry()` names its span `query GetNotes`, with
OpenTelemetry's `graphql.operation.name` and `graphql.operation.type`.

```json
{"level":"info","message":"POST /graphql 200","operationName":"AddNote","operationType":"mutation","status":200}
```

```ts no-check
// Tracing is one more middleware, given first, beside the logger.
const tracing = telemetry({ service: 'notes', exporters: [otlpExporter({ endpoint })] });
const app = base.fork().use(tracing).use(logger()).plugin((app) => graphql(app, { schema }));
```

- A batched body (`batching: true`, an array) is one line and one span: the
  type is `batch` and the name lists every operation's, `GetNotes,AddNote`.
- A request refused before it executes (a syntax error, a document that
  fails validation) names no operation. An anonymous one has a type alone.
- Over `ws: true`, the upgrade is one line and one span, and each
  operation on the socket another, from its `subscribe` message to its
  end: a line carrying the upgrade's `requestId`, its `duration` and
  `outcome` (`ok`, or `errors`, a `warn`), and a span that is a child of
  the upgrade's, `subscription OnNote`, an error when answered with errors.

### Auth errors in three layers

| Where it fails | The answer | Who answers |
| --- | --- | --- |
| a guard before the endpoint, such as `.use(bearer({ jwt }))` | `401`, `application/problem+json` under `errors: 'problem'` | the middleware, before GraphQL runs |
| a resolver, no viewer | `200 { "errors": [{ "extensions": { "code": "UNAUTHENTICATED" } }] }` | graxia, GraphQL's own format |
| a resolver, not allowed | `200 { "errors": [{ "extensions": { "code": "FORBIDDEN" } }] }` | graxia |

GraphQL's errors stay GraphQL's: they travel in `errors[]`, inside a 200, as
the GraphQL over HTTP specification has it, and clients such as Apollo read
the `code`. `errors: 'problem'` changes the HTTP layer around the endpoint
alone: a 500 from a middleware, a 405. A refusal graxia builds (a 413, a 415, a 400 for a bad body) keeps graxia's JSON format and its stable `extensions.code`.

### WebSocket clients

Apollo Client's `GraphQLWsLink` and urql's `subscriptionExchange` subscribe
over WebSocket, with the `graphql-ws` client library. graxia serves the
`graphql-transport-ws` protocol itself, so the server installs nothing: add
`ws: true`; server-sent events stay served at the same path. A browser page
on another origin must be listed in `csrf: { sameOrigin: { allowedOrigins } }`,
since graxia refuses a socket from an origin it does not know:

```ts no-check
graphql(app, { schema, ws: true }); // ws://localhost:3000/graphql too
```

The upgrade runs the base's middlewares, so `viewer` is read on it. A
browser cannot set `authorization` on a socket: have `viewerOf` read the
token from the URL too —

```ts no-check
const token =
	request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1] ??
	new URL(request.url).searchParams.get('token') ?? undefined;
```

— or from a cookie. The client's `connectionParams` arrive after the
upgrade, in the first message, so the base's middlewares never see them;
they are in each resolver's context. A shutdown closes the sockets with
`1001`. The client side, Apollo's and urql's, is in
[GraphQL over WebSocket](../../packages/graphql/docs/guide/websockets.md#clients).

## 6. Test it, in process

`graphqlClient` from `@softistx/alxia-graphql/testing` POSTs (or, with `method: 'GET'`, GETs) to the endpoint through
`app.fetch`, with no port, and hands back `status`, `data`, `errors` and the
`response` ([the testing guide](../../packages/graphql/docs/guide/testing.md)).

```ts
// file: src/app.spec.ts
import { describe, expect, spyOn, test } from 'bun:test';
import { graphqlClient } from '@softistx/alxia-graphql/testing';
import { app } from './app';
import { jwt } from './jwt';
import { db, pubsub } from './store';

type Data = Record<string, unknown>;

// POST /graphql in process, as a client would: no port, no server.
async function query(source: string, options: { as?: string; variables?: Data } = {}) {
	const token = options.as && (await jwt.sign({ sub: options.as }));
	return graphqlClient(app, { headers: token ? { authorization: `Bearer ${token}` } : {} }).query<Data>(source, {
		...(options.variables && { variables: options.variables }),
	});
}

const ADD = 'mutation ($text: String!) { addNote(text: $text) { id text author { name } } }';

describe('queries and mutations', () => {
	test('me is null with no token, and the user a token names', async () => {
		expect((await query('{ me { name } }')).data).toEqual({ me: null });
		expect((await query('{ me { name } }', { as: '1' })).data).toEqual({ me: { name: 'Ada' } });
	});

	test('no viewer is UNAUTHENTICATED, a stranger FORBIDDEN, the author allowed', async () => {
		const anonymous = await query(ADD, { variables: { text: 'Hello' } });
		expect(anonymous.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED');

		const added = await query(ADD, { as: '2', variables: { text: 'Hello' } });
		expect(added.errors).toBeUndefined();
		const id = (added.data?.['addNote'] as { id: string }).id;
		expect(added.data).toMatchObject({ addNote: { text: 'Hello', author: { name: 'Grace' } } });

		const del = 'mutation ($id: ID!) { deleteNote(id: $id) }';
		db.users.set('3', { id: '3', name: 'Alan', role: 'user' });
		const refused = await query(del, { as: '3', variables: { id } });
		expect(refused.errors?.[0]?.extensions?.code).toBe('FORBIDDEN');
		expect((await query(del, { as: '2', variables: { id } })).data).toEqual({ deleteNote: true });
	});
});

describe('the log', () => {
	test('a request line names the operation', async () => {
		const log = spyOn(console, 'log').mockImplementation(() => {});
		try {
			await query('query GetMe { me { name } }');
			const lines = log.mock.calls.map(([line]) => JSON.parse(String(line)));
			expect(lines).toMatchObject([
				{ message: 'POST /graphql 200', operationName: 'GetMe', operationType: 'query' },
			]);
		} finally {
			log.mockRestore();
		}
	});
});

describe('subscriptions', () => {
	test('noteAdded streams each note over server-sent events', async () => {
		const response = await app.request('/graphql', {
			method: 'POST',
			headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
			body: JSON.stringify({ query: 'subscription { noteAdded { text } }' }),
		});
		expect(response.headers.get('content-type')).toContain('text/event-stream');
		const reader = response.body?.getReader();
		if (reader === undefined) throw new Error('no body');
		// Publish until the stream carries it: the subscription starts as it is read.
		const publish = setInterval(() => pubsub.publish('noteAdded', { id: '9', text: 'Streamed', authorId: '1' }), 20);
		try {
			let seen = '';
			while (!seen.includes('Streamed')) {
				const { done, value } = await reader.read();
				if (done) throw new Error(`the stream ended: ${seen}`);
				seen += new TextDecoder().decode(value);
			}
			expect(seen).toContain('"noteAdded":{"text":"Streamed"}');
		} finally {
			clearInterval(publish);
			await reader.cancel();
		}
	});
});

describe('the IDE, the probes and the drain', () => {
	test('GraphiQL answers a browser in development alone; the probes need no token', async () => {
		// `bun test` sets NODE_ENV=test: the app is not in dev, and serves no page.
		const page = await app.request('/graphql', { headers: { accept: 'text/html' } });
		expect(page.headers.get('content-type') ?? '').not.toContain('text/html');
		expect((await app.request('/health')).status).toBe(200);
		expect((await app.request('/ready')).status).toBe(200);
	});

	test('on stop, readiness turns 503 and a subscription ends', async () => {
		const server = app.listen({ port: 0, signals: false });
		const url = `${server.url.href}graphql`;
		const subscription = await fetch(url, {
			method: 'POST',
			headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
			body: JSON.stringify({ query: 'subscription { noteAdded { text } }' }),
		});
		const events = subscription.text(); // resolves when the stream ends
		await Bun.sleep(100);
		const stopping = app.stop();
		expect((await app.request('/ready')).status).toBe(503);
		await events; // ended by the shutdown, not by the timeout
		await stopping;
	});
});
```

## 7. Harden it for production

The endpoint above works. What a GraphQL API exposed to the internet also
needs is not in a schema: one request can ask for a great deal, nothing says
who may ask how often, and the defaults that help a developer help an
attacker. Seven points, each a few lines. Add the packages the snippets use:

```sh
bun add @softistx/alxia-rate-limit
```

### Rate limit the endpoint

`@softistx/alxia-rate-limit` goes to `use` before the endpoint, and counts the
requests to it. Key it by the viewer, so one user's allowance is theirs
wherever they connect from, and by the client's address for an anonymous
request. Behind a proxy, the address is the proxy's unless the app reads the
header it appends to: that is `PROXY_HOPS` in [section 2](#2-the-viewer-a-middleware-every-resolver-reads)'s
base (`forwardedIp`, which never believes the entries the client wrote).

```ts
// file: src/limits.ts
import { rateLimit } from '@softistx/alxia-rate-limit';
import type { UserRecord } from './store';

// What is counted: the viewer's id, else the client's address. `undefined`
// is not counted: with no address (a request made in process, with no
// socket) there is nothing to count.
export const keyOf = ({ viewer, ip }: { viewer: UserRecord | null; ip: string | undefined }) =>
	viewer ? `user:${viewer.id}` : ip && `ip:${ip}`;

// `max` requests a minute for each key. Past it, a 429 with `Retry-After`.
export const limitTo = (max: number) =>
	rateLimit<{ viewer: UserRecord | null }>({ limit: max, windowMs: 60_000, key: keyOf });
```

**One HTTP request is not one operation.** A client may send an array of
operations in a single `POST` when `batching` is on, and a document may ask
for a hundred fields, or the same expensive field a hundred times under
aliases. The limit counts the request: keep `batching` off (its default), or
give it a small `limit`, and bound the cost of one operation with the next
point.

### Limit depth and complexity

graxia refuses a document before it executes when it nests deeper than
`limits.depth` (12 by default), uses more than `limits.aliases` aliases (30),
`limits.directives` directives (50) or `limits.rootFields` root fields (20), or
costs more than `limits.cost.max` (5 000). All are on by default; size them
from your own clients' largest legitimate operation. Depth is one dimension:
aliases, list sizes and fragments multiply the work at a depth that is
allowed, so give every list argument a maximum in the schema.

```ts
// file: src/operation-limits.ts
// A document past a limit is refused at validation, before a resolver runs:
// a 400 whose error carries `extensions.limit` and `extensions.fix`.
export const operationLimits = { depth: 8, aliases: 10, rootFields: 10 };
```

### Introspection and suggestions off in production

Introspection hands anyone the whole schema, the fields you meant to keep
quiet included, and "Did you mean…" hints leak field names from a typo. Both
are on for development, where GraphiQL needs them, and off when
`NODE_ENV=production` (the template's `start` script sets it). The production
app below says so itself, with `introspection: false` and `suggestions:
false`, so it holds whatever the environment says.

This hides the schema from a client that asks, not from one that guesses
field names: it is not authorisation.

### Masked errors

graxia always masks errors: an `Error` a resolver throws reaches the client
as `Unexpected error.` with a correlation id, and the original goes to
`onUnexpected` on the server. Leave it so. To tell the client something,
throw `exposedError(code, message)` from `@softistx/graxia`, or a `GraphQLError`
(shown as it is, so never put a secret in its message), with an
`extensions.code` the client can switch on.

```ts
// file: src/errors.ts
import { exposedError } from '@softistx/graxia';
import { GraphQLError } from 'graphql';

// What a client may read: a stable `code`, and a message meant for people.
export function invalid(message: string, field: string): GraphQLError {
	return new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT', field } });
}

export function notFound(what: string): Error {
	return exposedError('NOT_FOUND', `No ${what}`);
}
```

### Cap the body

A `POST` of a megabyte of JSON costs a megabyte of memory. Core's
`bodyLimit(bytes)` before `graphql(...)` sets the limit, and graxia enforces it
as its `limits.bodyBytes` (1 MiB without one; the endpoint's `bodyLimit` option
wins). A declared `Content-Length` over it is refused before the read; any
other body is counted as it arrives, and reading stops at the limit. A query is
a few kilobytes: 100 KiB is generous. A mutation that takes a file by
`multipart` needs a larger limit.

Put the call before `graphql(...)`, as in [Together](#together). A client gets
`413` with `extensions.code: 'BODY_TOO_LARGE'`, with a `Content-Length` or
without one (a chunked body), in graxia's JSON format whatever the app's
`errors` option says. A body that is not JSON is `400 BODY_NOT_JSON`, a wrong
`Content-Type` `415 UNSUPPORTED_MEDIA_TYPE`, a bad parameter `400
PARAMS_INVALID`: each a stable `extensions.code` (graxia's
[refusal codes](https://github.com/softistx/graxia/blob/develop/packages/core/docs/guide/http.md#refusal-codes)),
and the parser's own error is never sent. Under `Accept: application/json` (the default) a 400 refusal is a `200`; `413`, `415`, `404`, `405` and `406` never change.

### CSRF for a cookie-authenticated API

A bearer token in a header cannot be sent by another site's form. A
**cookie** can: a page on another origin may make the browser `POST` the
cookie to `/graphql`. `SameSite=Lax` on the cookie is the first line (a
cross-site `POST` does not carry it); graxia closes the rest, and its CSRF
prevention is **on by default**.

- A request a browser can send cross-site without a preflight (a `GET`, or a
  `POST` that is a form or plain text) is refused with a 403 unless it carries
  a custom header, `x-graphql-csrf` among the names it accepts by default
  (`csrf.requireHeader` sets your own list): a browser
  cannot add one to a request across origins without a CORS preflight, which
  `@softistx/alxia-cors` answers only for the origins you named. A JSON `POST` needs
  none, and a `POST` that is not JSON is a 415.
- `csrf: { sameOrigin: true }` goes further for a cookie-authenticated
  endpoint: a request whose `Origin` is not the endpoint's own is refused with
  a 403, unless it is in `csrf.sameOrigin.allowedOrigins`. A request with no
  `Origin` is not a browser's and passes.

```ts
// file: src/csrf.ts
// The header a client sends on a GET: graxia's default names (`x-graphql-csrf`
// among them) are replaced by this one, and a foreign `Origin` is refused.
export const csrf = {
	requireHeader: ['x-csrf'],
	sameOrigin: true,
};
```

### Persisted operations, briefly

A client that sends only the hash of an operation it registered at build
time cannot send any other: the strongest limit on what it can ask. graxia's
[trusted documents](https://github.com/softistx/graxia/blob/develop/packages/core/docs/guide/trusted-documents.md)
take a manifest, an id to document map that Relay and GraphQL Code Generator
write, and run only those documents when `mode` is `'strict'` (the default
when `NODE_ENV=production`):

```ts
// file: src/persisted.ts
// Hash to document: from a file the build wrote, here a literal.
export const operations = { '5f1bb2a0c2a0': '{ notes { text } }' };

// `strict` refuses any document that was not registered, the point of it.
// A client sends `documentId`, or Apollo's `extensions.persistedQuery`.
export const persisted = { manifest: operations, mode: 'strict' } as const;
```

### Together

```ts
// file: src/production.ts
import { logger } from '@softistx/alxia-logger';
import { base } from './context';
import { csrf } from './csrf';
import { limitTo } from './limits';
import { createLoaders } from './loaders';
import { operationLimits } from './operation-limits';
import { schema } from './schema';
import { graphql } from '@softistx/alxia-graphql';

export const production = base.fork()
	.use(logger())
	.use(limitTo(120)) // the probes above it are not counted
	.bodyLimit(100 * 1024) // a body past 100 KiB is refused (a 413), for the routes below
	.plugin((app) =>
		graphql(app, {
			schema,
			context: () => ({ loaders: createLoaders() }),
			csrf,
			limits: operationLimits,
			introspection: false,
			suggestions: false,
		}),
	);
```

A spec proves each point, in process. The app above has the real schema and
the real viewer; a small schema with a field that throws and a type that
nests itself shows what the real one has no field for.

```ts
// file: src/hardening.spec.ts
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { graphql } from '@softistx/alxia-graphql';
import { graphqlClient } from '@softistx/alxia-graphql/testing';
import { createSchema } from '@softistx/graxia';
import { base } from './context';
import { invalid, notFound } from './errors';
import { jwt } from './jwt';
import { limitTo } from './limits';
import { createLoaders } from './loaders';
import { operations, persisted } from './persisted';
import { production } from './production';
import { schema } from './schema';

// The CSRF header the production app asks of every request.
const client = (app: { fetch: typeof production.fetch }) => graphqlClient(app, { headers: { 'x-csrf': '1' } });

// A schema with what the real one lacks: a field that throws, a refusal for
// the client, and a type that contains itself.
const node = { name: 'root', get child(): unknown { return node; } };
const tiny = createSchema()({
	typeDefs: /* GraphQL */ `
		type Query { hello: String! boom: String! missing: String! bad: String! tree: Node! }
		type Node { name: String! child: Node! }
	`,
	resolvers: {
		Query: {
			hello: () => 'hi',
			boom: () => { throw new Error('connection string postgres://admin:hunter2@db'); },
			missing: () => { throw notFound('thing'); },
			bad: () => { throw invalid('Not an email', 'email'); },
			tree: () => node,
		},
	},
});

describe('rate limit', () => {
	test('a viewer and an address each have an allowance, and a batch is one request', async () => {
		const app = base.fork().use(limitTo(2)).plugin((app) =>
			graphql(app, {
				schema,
				context: () => ({ loaders: createLoaders() }),
				batching: { limit: 5 },
			}),
		);
		const server = app.listen({ port: 0, signals: false });
		const url = `${server.url.href}graphql`;
		const send = (body: unknown, token?: string) =>
			fetch(url, {
				method: 'POST',
				headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
				body: JSON.stringify(body),
			});
		try {
			const ada = await jwt.sign({ sub: '1' });
			const grace = await jwt.sign({ sub: '2' });
			const three = Array.from({ length: 3 }, () => ({ query: '{ me { name } }' }));
			expect((await send(three, ada)).status).toBe(200); // three operations, one request
			expect((await send(three, ada)).status).toBe(200);
			const refused = await send(three, ada);
			expect(refused.status).toBe(429);
			expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
			expect((await send(three, grace)).status).toBe(200); // another viewer, another allowance
			await send({ query: '{ notes { text } }' });
			await send({ query: '{ notes { text } }' });
			expect((await send({ query: '{ notes { text } }' })).status).toBe(429); // no viewer: by address
		} finally {
			await server.stop(true);
		}
	});
});

describe('depth', () => {
	test('a document nested deeper than the limit is refused before it runs', async () => {
		const app = alxia().plugin((app) => graphql(app, { schema: tiny, limits: { depth: 2 } }));
		const deep = await graphqlClient(app, { headers: { 'x-graphql-csrf': '1' } }).query('{ tree { child { child { child { name } } } } }');
		expect(deep.errors?.[0]?.extensions?.['code']).toBe('GRAPHQL_VALIDATION_FAILED');
		expect(deep.errors?.[0]?.message).toContain('exceeds the limit of 2');
		const shallow = await graphqlClient(app, { headers: { 'x-graphql-csrf': '1' } }).query('{ tree { name } }');
		expect(shallow.data).toEqual({ tree: { name: 'root' } });
	});
});

describe('introspection', () => {
	const query = '{ __schema { queryType { name } } }';
	const ask = (introspection: boolean) =>
		graphqlClient(
			alxia().plugin((app) => graphql(app, { schema: tiny, introspection })),
			{ headers: { 'x-graphql-csrf': '1' } },
		).query(query);

	test('is refused when it is off, and answers when it is on', async () => {
		const refused = await ask(false);
		expect(refused.errors?.[0]?.extensions?.['code']).toBe('GRAPHQL_VALIDATION_FAILED');
		expect((await ask(true)).data).toEqual({ __schema: { queryType: { name: 'Query' } } });
	});

	test('the real app refuses it too', async () => {
		const refused = await client(production).query(query);
		expect(refused.errors?.[0]?.extensions?.['code']).toBe('GRAPHQL_VALIDATION_FAILED');
	});
});

describe('errors', () => {
	const app = alxia().plugin((app) => graphql(app, { schema: tiny }));
	const ask = (field: string) => graphqlClient(app, { headers: { 'x-graphql-csrf': '1' } }).query(`{ ${field} }`);

	test('an Error is masked, a GraphQLError reaches the client with its extensions', async () => {
		const masked = await ask('boom');
		expect(masked.errors?.[0]?.message).toBe('Unexpected error.');
		expect(JSON.stringify(masked)).not.toContain('hunter2');
		expect((await ask('bad')).errors?.[0]).toMatchObject({
			message: 'Not an email',
			extensions: { code: 'BAD_USER_INPUT', field: 'email' },
		});
	});

	test('exposedError reaches the client with its code', async () => {
		const { errors } = await ask('missing');
		expect(errors?.[0]).toMatchObject({ message: 'No thing', extensions: { code: 'NOT_FOUND' } });
	});
});

describe('the body, and CSRF', () => {
	test('a body past the limit is refused, and no operation runs', async () => {
		const { status, data, errors } = await client(production).query(`{ me { name } } # ${'x'.repeat(200 * 1024)}`);
		expect(status).toBe(413);
		expect(errors?.[0]?.extensions?.code).toBe('BODY_TOO_LARGE');
		expect(data).toBeUndefined();
	});

	test('a GET with no CSRF header is refused, a form is a 415, JSON with the header runs', async () => {
		// A GET carries no content type, so graxia asks for the header: the client sends none of its own.
		const get = { method: 'GET' } as const;
		expect((await graphqlClient(production).query('{ me { name } }', get)).status).toBe(403);
		expect((await client(production).query('{ me { name } }', get)).data).toEqual({ me: null });
		const form = await production.request('/graphql', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-csrf': '1' },
			body: 'query=%7Bme%7Bname%7D%7D',
		});
		expect(form.status).toBe(415);
		expect((await client(production).query('{ me { name } }')).data).toEqual({ me: null });
	});

	test('a request from another origin is refused', async () => {
		const refused = await production.request('/graphql', {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin: 'https://evil.example', 'x-csrf': '1' },
			body: JSON.stringify({ query: '{ me { name } }' }),
		});
		expect(refused.status).toBe(403);
	});
});

describe('persisted operations', () => {
	test('a registered id runs on alxia, an arbitrary document does not', async () => {
		const app = base.fork().plugin((app) =>
			graphql(app, { schema, context: () => ({ loaders: createLoaders() }), trustedDocuments: persisted }),
		);
		const [documentId] = Object.keys(operations);
		if (documentId === undefined) throw new Error('no operation');
		const post = (body: object) =>
			app.request('/graphql', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'x-graphql-csrf': '1' },
				body: JSON.stringify(body),
			});
		// The id alone, over POST and over GET: no document is sent.
		const known = await post({ documentId });
		expect(await known.json()).toEqual({ data: { notes: [] } });
		const get = await app.request(`/graphql?documentId=${documentId}`, { headers: { 'x-graphql-csrf': '1' } });
		expect(await get.json()).toEqual({ data: { notes: [] } });
		const unknown = await (await post({ documentId: 'not-registered' })).json();
		expect(unknown.errors[0].extensions.code).toBe('PERSISTED_QUERY_NOT_FOUND');
		const arbitrary = await (await post({ query: '{ notes { text } }' })).json();
		expect(arbitrary.errors[0].extensions.code).toBe('PERSISTED_QUERY_ONLY');
	});
});
```

## Reference

- [Mounting the endpoint](../../packages/graphql/docs/guide/endpoint.md):
  options, where it is served, what it answers, errors, health and shutdown
- [The typed context](../../packages/graphql/docs/guide/context.md):
  `GraphQLContext`, headers and cookies from a resolver, a token with
  `@softistx/alxia-jwt`
- [Plugins and options](../../packages/graphql/docs/guide/plugins.md):
  masked errors, batching, subscriptions, depth limits, response caching
- [Harden it for production](../../packages/graphql/docs/guide/production.md):
  the guide page of [section 7](#7-harden-it-for-production)
- [GraphiQL and Apollo Sandbox](../../packages/graphql/docs/guide/ide.md)
- [GraphQL over WebSocket](../../packages/graphql/docs/guide/websockets.md):
  `ws: true`, Apollo Client's and urql's WebSocket links
- [The operation in the log and the trace](../../packages/logger/docs/guide.md#a-graphql-operation)
- [Health and shutdown](../../packages/core/docs/guide/health-and-shutdown.md#graphql)
- [Errors](../../packages/core/docs/guide/errors.md#graphql),
  [Authentication](authentication.md), [Testing](testing.md),
  [Deploying](deploying.md)
- [`@softistx/alxia-graphql` troubleshooting](../../packages/graphql/docs/troubleshooting.md)
