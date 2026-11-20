# Guide

This page covers everything `logger()` does to a request: the id it gives
it, the entry it writes once the request is answered, the headers it adds
to the response, and the `log` and `requestId` the routes after it read.

```ts
import { alxia } from '@softistx/alxia';
import { logger } from '@softistx/alxia-logger';

const app = alxia()
	.use(logger())
	.get('/orders/:id', ({ params, log, requestId, reply }) => {
		log.info('order read', { order: params.id });
		return reply(200, { id: params.id, requestId });
	});

app.listen(3000);
```

`GET /orders/7` prints two JSON lines on stdout, both carrying the same
`requestId`, and answers with that id in `X-Request-Id` and the time it
took in `Server-Timing`:

```json
{"order":"7","time":"2026-10-01T09:12:03.512Z","level":"info","requestId":"0b9e…","message":"order read"}
{"time":"2026-10-01T09:12:03.513Z","level":"info","requestId":"0b9e…","message":"GET /orders/7 200","method":"GET","path":"/orders/7","status":200,"duration":1.42,"ip":"127.0.0.1"}
```

## Options

```ts
function logger(options?: LoggerOptions): Middleware<…> // give it to `app.use`, first

interface LoggerOptions {
	readonly write?: (entry: LogEntry) => void;
	readonly header?: string;
	readonly generateId?: () => string;
	readonly trustIncomingId?: boolean;
	readonly serverTiming?: boolean;
	readonly skip?: (request: Request, url: URL) => boolean;
}
```

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `write` | `(entry: LogEntry) => void` | `console.log(JSON.stringify(entry))` | where every entry goes: the request's entry and each `log` call; a throw or a rejection loses that entry, never the request |
| `header` | `string` | `'x-request-id'` | the header the id is read from, and sent back in |
| `generateId` | `() => string` | `crypto.randomUUID()` | makes the id of a request that brings none, or none that is kept; an id that fails the incoming-id rule, or a throw, falls back to `crypto.randomUUID()` |
| `trustIncomingId` | `boolean` | `true` | whether an id the request brings is kept |
| `serverTiming` | `boolean` | `true` | whether the response gets `Server-Timing: total;dur=<ms>` |
| `skip` | `(request: Request, url: URL) => boolean` | none | requests that get no entry of their own; a throw logs the request |

### `write`

Called synchronously with each entry, an object rather than a string, so it
can go to any sink. To a file, one JSON line each:

```ts
const file = Bun.file('requests.log').writer();

app.use(logger({ write: (entry) => file.write(`${JSON.stringify(entry)}\n`) }));
```

To a logger that already has levels, such as pino, whose `info`, `warn`
and `error` take an object and a message:

```ts
import pino from 'pino';

const sink = pino();

app.use(logger({ write: ({ level, message, ...fields }) => sink[level](fields, message) }));
```

Logging never breaks a request. A `write` that throws, or returns a
promise that rejects, loses that entry only: the middleware catches the error
and prints it with `console.error`. The request is answered as it would have been, with its `X-Request-Id` and
`Server-Timing`, and a `log.info`, `log.warn` or `log.error` in a route
does not turn it into a 500:

```ts
const app = alxia()
	.use(logger({ write: () => { throw new Error('sink down'); } }))
	.get('/orders/:id', ({ log, reply }) => {
		log.info('order read'); // lost, and `Error: sink down` on stderr
		return reply(200, 'ok'); // still 200, with both headers
	});
```

`write` is not awaited: the response does not wait for it. An `async`
`write` whose promise rejects is caught the same way, its error printed
with `console.error` once it rejects, so a sink that sends each entry over
the network needs no `catch` of its own:

```ts
app.use(
	logger({
		write: async (entry) => {
			await fetch('https://logs.internal/entries', { method: 'POST', body: JSON.stringify(entry) });
		},
	}),
);
```

### `header`

The header is matched without regard to case, as every header is. Name the
one your proxy or your other services already use:

```ts
app.use(logger({ header: 'x-correlation-id' }));
```

### `generateId`

An id from a library you already use, or one sortable by time:

```ts
app.use(logger({ generateId: () => Bun.randomUUIDv7() })); // sortable by time
```

The id it makes must pass the same rule as an incoming one (see
[`trustIncomingId`](#trustincomingid)): 1 to 128 letters, digits, `_`,
`.`, `:`, `@` and `-`. One that does not, an empty string, a space, a
129th character, is replaced by a `crypto.randomUUID()` without a word. A
`generateId` that throws is replaced the same way, and its error printed
with `console.error`:

```ts
app.use(logger({ generateId: () => 'a b' })); // X-Request-Id: a new UUID, not "a b"
```

### `trustIncomingId`

When it is on, an id the request brings in `header` is kept, so a proxy, a
gateway or a calling service can thread one id through every hop. It is
kept only if it is 1 to 128 characters of letters, digits, `_`, `.`, `:`,
`@` and `-`:

```ts
/^[\w.:@-]{1,128}$/
```

Anything else (a space, a newline, a 129th character) is dropped without a
word, and a new id is made. An app that faces the internet directly, with
no proxy setting the header, should turn it off, so a client cannot choose
the id its requests are logged under:

```ts
app.use(logger({ trustIncomingId: false }));
```

### `serverTiming`

On by default: the response gets `total;dur=<ms>`, which the browser's
developer tools show in the request's timing tab. The entry is appended, so
a `Server-Timing` the route already set is kept beside it. Turn it off when
the timing should not leave the server:

```ts
app.use(logger({ serverTiming: false }));
```

### `skip`

A skipped request still gets its id, its header and its `Server-Timing`;
only its own entry is not written. What a route logs through `log` is still
written:

```ts
app.use(logger({ skip: (_, url) => url.pathname === '/health' || url.pathname.startsWith('/assets/') }));
```

A `skip` that throws logs the request, as if it had returned `false`, and
its error is printed with `console.error`.

## The request's entry

Once a request is answered, the middleware writes one `LogEntry`:

```ts
interface LogEntry {
	readonly time: string;                      // ISO 8601, when the entry is written
	readonly level: 'info' | 'warn' | 'error';
	readonly requestId: string;
	readonly message: string;                   // "GET /orders/7 200"
	readonly method?: string;
	readonly path?: string;
	readonly status?: number;
	readonly duration?: number;                 // milliseconds, two decimals
	readonly timeToHeaders?: number;            // a streamed body's: milliseconds to its headers
	readonly outcome?: 'completed' | 'aborted' | 'errored'; // a streamed body's
	readonly ip?: string;
	readonly operationName?: string;            // a GraphQL operation's, when `@softistx/alxia-graphql` served it
	readonly operationType?: string;            // `query`, `mutation`, `subscription` or `batch`
	readonly [field: string]: unknown;          // the fields given to `log`
}
```

| Field | Value |
| --- | --- |
| `level` | `info` below 400, `warn` from 400 to 499, `error` from 500; a streamed body that was `aborted` is at least `warn`, one that `errored` is `error` |
| `message` | `<method> <path> <status>`, then the `outcome` when it is not `completed`: `GET /events 200 aborted` |
| `path` | the URL's path, **without** its query string, so a token in the query never reaches the log |
| `duration` | from the moment `logger()` receives the request to the moment its response is settled, rounded to two decimals: everything after it in the chain is counted. For a streamed body, to the end of that body |
| `timeToHeaders` | a streamed body's only: from the request to the response, when the headers leave. The key is absent on any other entry |
| `outcome` | a streamed body's: `completed` when it was sent whole, `aborted` when the client left before its end, `errored` when the stream failed. An operation over a socket's: `ok`, or `errors` when it was answered with errors ([below](#the-operations-of-a-socket)). The key is absent on any other entry |
| `ip` | the app's `ctx.ip`; the key is absent when it is `undefined` |
| `operationName`, `operationType` | a GraphQL operation's: see below. Both keys are absent on a request no GraphQL endpoint executed an operation for |

### A GraphQL operation

Every call to a GraphQL endpoint is one `POST /graphql`, so the line alone
cannot tell a `GetNotes` from an `AddNote`. `@softistx/alxia-graphql` tells the
observers around it the operation it executes (`operationOf`, from
`@softistx/alxia`: neither package imports the other), and the entry gains two
fields; `message` is unchanged:

```json
{"time":"…","level":"info","requestId":"…","message":"POST /graphql 200","method":"POST","path":"/graphql","status":200,"duration":3.1,"operationName":"GetNotes","operationType":"query"}
```

- `operationType` is `query`, `mutation` or `subscription`. An anonymous
  operation has a type and no `operationName`.
- A batched body (`batching: true`, an array) is one line: `operationType`
  is `batch`, and `operationName` lists every named operation's name,
  joined by commas, `GetNotes,AddNote`.
- A request refused before it executes (a syntax error, a document that
  fails validation) has neither field.
- A subscription over server-sent events is a streamed body: its line is
  written when the stream ends, with the operation.
- Over `ws: true`, the upgrade is one line, and each operation on the
  socket another ([below](#the-operations-of-a-socket)).

### The operations of a socket

A socket's upgrade is answered before its first operation runs, so its
line cannot name one. Each operation `@softistx/alxia-graphql` runs over `ws: true`
gets a line of its own instead, written once it ended: a query or a
mutation once its result is sent, a subscription once it completed, its
client stopped it or the socket closed. The upgrade keeps its own line,
and every operation's carries the upgrade's `requestId`, so one `grep`
finds a connection and all it ran:

```json
{"time":"…","level":"info","requestId":"7f3c…","message":"GET /graphql 200","method":"GET","path":"/graphql","status":200,"duration":0.9}
{"time":"…","level":"info","requestId":"7f3c…","message":"query GetNotes","method":"GET","path":"/graphql","duration":2.4,"outcome":"ok","operationName":"GetNotes","operationType":"query"}
{"time":"…","level":"warn","requestId":"7f3c…","message":"subscription OnNote errors","method":"GET","path":"/graphql","duration":5130.2,"outcome":"errors","operationName":"OnNote","operationType":"subscription"}
```

- `message` is the operation's type and name, `errors` added when it was
  answered with errors: a resolver that threw, a document that fails
  validation, a subscription that failed. Such a line is a `warn`; an
  operation answered whole is an `info`.
- `duration` runs from the operation's `subscribe` message to its end: a
  subscription's covers its whole stream.
- It has no `status`: the socket has none per operation.
- A socket `skip` leaves out has no line, nor have its operations.
- No configuration: `logger()` subscribes during the upgrade with core's
  `onOperation`, and `@softistx/alxia-graphql` tells it of each operation with
  `startOperation`; neither package imports the other. A socket route of
  your own reports its operations the same way
  ([core's plugin guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/writing-a-plugin.md)).

### A streamed body

A response whose body is a stream of unknown length (a React Router page
rendered as it goes, an `eventStream` reply, a `ReadableStream` of your
own) is logged once that body has ended, not when the handler returned
it. Its `duration` is the time to the last byte, `timeToHeaders` the time
to the response, and `outcome` says how it ended (the schema here is Zod's,
`bun add zod`; any Standard Schema works):

```ts
import { alxia, eventStream, responds } from '@softistx/alxia';
import { logger } from '@softistx/alxia-logger';
import { z } from 'zod';

const Tick = eventStream(z.object({ n: z.number() }));

const app = alxia()
	.use(logger())
	.get('/ticks', responds({ 200: Tick }), ({ reply }) =>
		reply(
			200,
			(async function* () {
				for (let n = 0; ; n++) {
					yield { n };
					await Bun.sleep(1000);
				}
			})(),
		),
	);
// the client closes the tab after five seconds:
// {"level":"warn","message":"GET /ticks 200 aborted","status":200,"duration":5004.1,"timeToHeaders":0.62,"outcome":"aborted",…}
```

The middleware passes such a body through a stream of its own, one chunk at a
time, and writes the entry when it is read to its end, cancelled (the
client left: Bun cancels the body, and the cancel goes on to the source,
so an event stream's generator is released) or failed. An endless event
stream is logged once its client leaves, never before.

A response with no body (a `204`, a `HEAD`, a redirect) or a body whose
`Content-Length` header is set (`@softistx/alxia` sets it on every reply of
a string, JSON, a buffer or a file) is logged at once and left as it is, with no
`timeToHeaders` and no `outcome`. Bun sends those bodies without
JavaScript, a file with `sendfile`, and wrapping them would cost that:
their `duration` stops when the response is handed over, so a large file
sent to a slow client takes longer than its `duration`.

A raw `Response` a handler or a middleware builds (`Response.json(…)`, `new Response(Bun.file(…))`)
has no `Content-Length` header until Bun sends it, so it is treated as a
stream: logged once sent, with `timeToHeaders` and an `outcome`. Set the
header, and it is logged at once and a file is sent with `sendfile`:

```ts
const file = Bun.file('report.pdf');
return new Response(file, { headers: { 'content-length': String(file.size) } });
```

What decides is the `Content-Length` of the response when `logger()`
sees it on the way out. `@softistx/alxia-compress` removes it from the body it
compresses: with `use(compress())` declared **before** `use(logger())`,
a compressed JSON reply is a stream by then, and is logged with
`timeToHeaders` and `outcome: "completed"` once sent. Declared after it,
as `logger()` should be, compress runs later and the reply is logged at
once.

`Server-Timing` leaves with the headers, before the body: its `total` is
`timeToHeaders`, not the final `duration`.

A request that fails because its client hung up mid-request is logged
with `status` 499, at `warn`: `@softistx/alxia` answers it so, and prints
nothing else. A handler that replies despite the abort is logged with its
own status.

Every request is answered, so every request gets an entry: a 404 or a 405
that matched no route, a 500 from a handler that threw, a 401 a guard
declared after `logger()` sent on its own. `logger()` settles the rest of
the chain, so the entry holds the response the client gets, whatever
answered it: a middleware's reply, an `HttpError`'s status, a 500. The error
behind a 500 is not in the entry; the app prints it with `console.error`,
and [a middleware](#in-a-middleware-that-catches-errors) can log it with
the request's id.

`ip` is the connection's address unless the app reads it otherwise. Behind
a proxy, that is the proxy; read the header it sets with the app's `ip`
option:

```ts
const app = alxia({
	ip: (request, server) =>
		request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
		server?.requestIP(request)?.address,
}).use(logger());
```

`app.request` and `app.fetch` run without a server, so their entries have
no `ip`.

## `log` and `requestId`

The routes declared after `use(logger())`, and every middleware after it,
read two more keys from their context. `LoggerContext` is their type:

```ts
interface RequestLog {
	info(message: string, fields?: Record<string, unknown>): void;
	warn(message: string, fields?: Record<string, unknown>): void;
	error(message: string, fields?: Record<string, unknown>): void;
}

interface LoggerContext {
	readonly requestId: string;
	readonly log: RequestLog;
}
```

Each call writes one entry through `write`, with the fields spread in
first, then `time`, `level`, `requestId` and `message`. Those four always
win, so a field of the same name is replaced:

```ts
log.info('paid', { order: 7, amount: 1200 });
// {"order":7,"amount":1200,"time":"…","level":"info","requestId":"…","message":"paid"}

log.info('paid', { requestId: 'mine', level: 'error' });
// {"requestId":"<the request's id>","level":"info",…}: the request's own values
```

`requestId` is the same string sent back in the header: hand it to the
services you call, so their logs carry it too:

```ts
app.use(logger()).post('/checkout', async ({ requestId, log, reply }) => {
	const response = await fetch('https://payments.internal/charges', {
		method: 'POST',
		headers: { 'x-request-id': requestId },
	});
	if (!response.ok) log.warn('charge refused', { status: response.status });
	return reply(response.ok ? 200 : 502, { requestId });
});
```

### Declared before, or after

`log` and `requestId` are added to the context by the middleware, so they
reach only what is declared after `use(logger())`: the routes, and the
middlewares and `derive`s that follow. A route declared before it is a
compile error, `Property 'log' does not exist`
([Troubleshooting](troubleshooting.md#property-log-does-not-exist-on-type-context)).
In a middleware of your own, after `logger()`, they are there, once it
names what it reads, `defineMiddleware<LoggerContext>()`:

```ts
import { defineMiddleware } from '@softistx/alxia';
import type { LoggerContext } from '@softistx/alxia-logger';

app
	.use(logger())
	.use(
		defineMiddleware<LoggerContext>()(({ request, log }, next) => {
			const user = request.headers.get('x-user');
			if (user === null) log.warn('anonymous request');
			return next({ user });
		}),
	);
```

### In a middleware that catches errors

An error is a rejection through `next()`. A middleware declared **after**
`logger()` can catch it, log it with the request's id, and rethrow it so
the app still answers as it would have:

```ts
import { defineMiddleware } from '@softistx/alxia';
import type { LoggerContext } from '@softistx/alxia-logger';

app
	.use(logger())
	.use(
		defineMiddleware<LoggerContext>()(async ({ log }, next) => {
			try {
				return await next();
			} catch (error) {
				log.error('request failed', { error: String(error) });
				throw error; // the app still answers 500
			}
		}),
	)
	.get('/boom', () => {
		throw new Error('boom');
	});
```

The entry `request failed` comes first, then `GET /boom 500` at `error`
level, both with the same `requestId`. A `try`/`catch` declared **before**
`logger()` still catches the error, but `logger()` logs the response the
error would be answered with, not the catcher's reply (see
[Where it sits in the app](#where-it-sits-in-the-app)).

## Where it sits in the app

`logger()` is a middleware. It gives the request its id, adds `log` and
`requestId` to the context, runs the rest of the chain, settles its
response, writes the entry and sets the headers. Middlewares run in the
order they are declared, each wrapping the next, and a `use()` on the app
runs on **every** request, so:

- every request is logged and gets the header, a 404 or a 405 included,
  and including the routes declared before `use(logger())`, which however
  do not read `log`;
- mount it first: its `duration` then covers every middleware after it.
  Observers (`logger`, `telemetry`, `secureHeaders`, `cors`, `compress`)
  go first, so they wrap everything, 404s included;
- an error-handling middleware, a `try`/`catch` around `next()`, goes
  **after** `logger()`: `logger()` settles `next()` and logs the response the
  error would be answered with (an `HttpError`'s status or a 500),
  then the error goes on, so a `try`/`catch` catches it wherever it stands,
  and is logged only when it stands after `logger()`;
- a `use()` inside a `group` stays inside it: its routes, and a request no
  route matches under the group's prefix, are logged by it; nothing outside
  the prefix, nor a route declared after the group. To log everything, `use`
  it on the app.

```ts
import { alxia } from '@softistx/alxia';
import { logger } from '@softistx/alxia-logger';

const app = alxia()
	.use(logger({ skip: (_, url) => url.pathname === '/health' }))
	.get('/health', ({ reply }) => reply(200, 'ok'))
	.group('/api', (api) => api.get('/me', ({ log, reply }) => {
		log.info('me');
		return reply(200, 'ok');
	}));
```

`duration` stops when the response object is ready, or, for a streamed
body, when that body has been sent ([A streamed body](#a-streamed-body)).

A WebSocket upgrade gets one entry, its status the `200` of the stand-in
response a middleware reads once the socket is open, and no
`X-Request-Id` on its `101`: the stand-in's headers are not sent. Each
operation over a `ws: true` socket gets an entry of its own
([The operations of a socket](#the-operations-of-a-socket)).

## Testing

`write` makes the log a value a test can read. Through `app.request`, with
no server to listen:

```ts
import { expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { type LogEntry, logger } from '@softistx/alxia-logger';

const entries: LogEntry[] = [];
const app = alxia()
	.use(logger({ write: (entry) => entries.push(entry) }))
	.get('/hello', ({ requestId, log, reply }) => {
		log.info('greeting', { who: 'ada' });
		return reply(200, requestId);
	});

test('every entry carries the id sent back', async () => {
	entries.length = 0;
	const response = await app.request('/hello', { headers: { 'x-request-id': 'abc-123' } });
	expect(response.headers.get('x-request-id')).toBe('abc-123');
	expect(entries.map((entry) => entry.message)).toEqual(['greeting', 'GET /hello 200']);
	expect(entries.every((entry) => entry.requestId === 'abc-123')).toBe(true);
});
```

A fixed `generateId` makes the id predictable when the request brings none:

```ts
const app = alxia().use(logger({ write: () => {}, generateId: () => 'test-id' }));
```

A streamed route's entry is written only once its body has been read or
cancelled, so read it before reading `entries`:

```ts
const response = await app.request('/ticks');
await response.body?.cancel(); // or `await response.text()` for a body that ends
await Bun.sleep(0);
expect(entries.at(-1)).toMatchObject({ path: '/ticks', outcome: 'aborted' });
```

## See also

- [Troubleshooting](troubleshooting.md): a missing header, a missing `log`,
  an id that was not kept.
- [`@softistx/alxia`'s middlewares](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/middleware.md):
  the order a request runs through the middlewares, and `derive`.
