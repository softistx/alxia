# Troubleshooting

Each entry is headed by the text you see: an error from `tsc`, a line in
the server log, or, for what prints nothing, what you see in your traces.

**Install**

- [`404 / no version matching, or 401 from npm.softistx.com`](#404--no-version-matching-or-401-from-npmsoftistxcom)

**Types**

- [`Property 'span' does not exist on type 'Context<…>'`](#property-span-does-not-exist-on-type-context)
- [`Type 'TelemetryMiddleware' is not assignable to type '"this looks like a factory given uncalled: call it, as use(cors()) and not use(cors)"'`](#type-telemetrymiddleware-is-not-assignable-to-type-this-looks-like-a-factory-given-uncalled-call-it-as-usecors-and-not-usecors)
- [`Property 'service' is missing in type '…' but required in type '{ readonly service: string; readonly instance?: undefined; }'`](#property-service-is-missing-in-type--but-required-in-type--readonly-service-string-readonly-instance-undefined-)
- [`Type 'Telemetry' is not assignable to type 'undefined'`](#type-telemetry-is-not-assignable-to-type-undefined)
- [`Object literal may only specify known properties, and 'version' does not exist in type 'Hooks & { readonly instance: Telemetry; … }'`](#object-literal-may-only-specify-known-properties-and-version-does-not-exist-in-type-hooks---readonly-instance-telemetry--)
- [`Type 'string | undefined' is not assignable to type 'string'` in `spanName`](#type-string--undefined-is-not-assignable-to-type-string-in-spanname)

**Server log**

- [`[telemetry] export failed`](#telemetry-export-failed)

**Missing signals**

- [Nothing is exported, or the last requests are missing](#nothing-is-exported-or-the-last-requests-are-missing)
- [A log written in a route has no `traceId`, or never arrives](#a-log-written-in-a-route-has-no-traceid-or-never-arrives)
- [A log written outside a request never arrives](#a-log-written-outside-a-request-never-arrives)
- [Logs carry a `traceId`, but its span is never exported](#logs-carry-a-traceid-but-its-span-is-never-exported)
- [Spans stop arriving, and the app still answers](#spans-stop-arriving-and-the-app-still-answers)
- [No span for a WebSocket message](#no-span-for-a-websocket-message)
- [A request no route matched has no span, or a request has none at all](#a-request-no-route-matched-has-no-span-or-a-request-has-none-at-all)
- [The response has no `traceparent` header](#the-response-has-no-traceparent-header)

**Unexpected spans**

- [The span starts a new trace although the caller sent `traceparent`](#the-span-starts-a-new-trace-although-the-caller-sent-traceparent)
- [`spanName` only shows on requests no route matched](#spanname-only-shows-on-requests-no-route-matched)
- [A streamed request's span lasts as long as its stream](#a-streamed-requests-span-lasts-as-long-as-its-stream)
- [A span has an exception, and its status is `ok`](#a-span-has-an-exception-and-its-status-is-ok)

## Install

### `404 / no version matching, or 401 from npm.softistx.com`

**When:** `bun add` or `bun install` of `@softistx/telemetry`: against npmjs with a range older than the versions below (404 / no version matching), or through a leftover `@softistx` scope entry pointing at `npm.softistx.com` without its read token (401).

**Why:** versions before 0.4.0 were never published on npmjs, which is the only registry of `@softistx/telemetry`. The 401 comes from `npm.softistx.com` itself, which apps no longer hold a token for.

**Fix:** drop the `@softistx` scope entry from `bunfig.toml` (or `.npmrc`) and bump to `@softistx/telemetry` `^0.4.0` or later.

## Types

### `Property 'span' does not exist on type 'Context<…>'`

```text
error TS2339: Property 'span' does not exist on type 'Context<Empty, "/before", Empty>'.
```

**When:** a route reads `span` or `telemetry`, and is declared before
`use(telemetry(...))`.

**Why:** the middleware gives `span` and `telemetry` to what is declared
after it. The request is still traced, since a `use()` on the app runs on
every request; the route only cannot reach it.

**Fix:** `use` it first:

```ts
const app = alxia()
	.use(telemetry({ service: 'checkout', exporters: [consoleExporter()] }))
	.get('/orders/:id', ({ params, span, reply }) => {
		span?.attribute('order.id', params.id);
		return reply(200, { id: params.id });
	});
```

### `Type 'TelemetryMiddleware' is not assignable to type '"this looks like a factory given uncalled: call it, as use(cors()) and not use(cors)"'`

```text
error TS2345: Argument of type '(options: TelemetryPluginOptions) => TelemetryMiddleware' is not assignable to parameter of type '…'.
  …
      Type 'TelemetryMiddleware' is not assignable to type '"this looks like a factory given uncalled: call it, as use(cors()) and not use(cors)"'.
```

**When:** `app.use(telemetry)`, the factory given uncalled. The message names
`cors` as its example, whichever factory it is. It also throws where it is
declared, since alxia 0.5, rather than answering each request with a 500:

```text
TypeError: use(): argument 1 looks like a factory (telemetry): call it, use(telemetry())
```

**Why:** `telemetry` makes the middleware; it is not the middleware. A
function that returns a function is no middleware, and `telemetry` is marked
as a factory, so `use`, a route and `plugin` refuse it.

**Fix:** call it, with a `service` or an `instance`:

```ts
alxia().use(telemetry({ service: 'checkout', exporters: [consoleExporter()] }));
```

### `Property 'service' is missing in type '…' but required in type '{ readonly service: string; readonly instance?: undefined; }'`

```text
error TS2345: Argument of type '{ exporters: never[]; }' is not assignable to parameter of type 'TelemetryPluginOptions'.
  Type '{ exporters: never[]; }' is not assignable to type 'Hooks & TelemetryOptions & { readonly service: string; readonly instance?: undefined; }'.
    Property 'service' is missing in type '{ exporters: never[]; }' but required in type '{ readonly service: string; readonly instance?: undefined; }'.
```

**When:** `telemetry({ exporters: [...] })`, with neither `service` nor
`instance`.

**Why:** the telemetry it builds needs a service name: every signal
groups by it, and there is no default.

**Fix:** name the service, or hand over a telemetry you built:

```ts
telemetry({ service: 'checkout', exporters: [consoleExporter()] });
```

### `Type 'Telemetry' is not assignable to type 'undefined'`

```text
error TS2345: Argument of type '{ service: string; instance: Telemetry; }' is not assignable to parameter of type 'TelemetryPluginOptions'.
  Types of property 'instance' are incompatible.
    Type 'Telemetry' is not assignable to type 'undefined'.
```

**When:** `telemetry({ service, instance })`.

**Why:** `service` builds a telemetry, `instance` adopts one; the middleware
writes to exactly one.

**Fix:** keep `instance`, whose service name was given to `createTelemetry`:

```ts
const instance = createTelemetry('checkout', { exporters: [consoleExporter()] });

telemetry({ instance });
```

### `Object literal may only specify known properties, and 'version' does not exist in type 'Hooks & { readonly instance: Telemetry; … }'`

```text
error TS2353: Object literal may only specify known properties, and 'version' does not exist in type 'Hooks & { readonly instance: Telemetry; readonly service?: undefined; }'.
```

The same for `exporters`, `sampler`, `environment`, or any other
`@softistx/telemetry` option.

**When:** `@softistx/telemetry` options next to `instance`.

**Why:** an adopted telemetry is already built; the middleware cannot change
its exporters or its resource.

**Fix:** give them to `createTelemetry`:

```ts
const instance = createTelemetry('checkout', {
	version: '1.4.0',
	exporters: [consoleExporter()],
});

telemetry({ instance, traceResponse: true });
```

### `Type 'string | undefined' is not assignable to type 'string'` in `spanName`

```text
error TS2322: Type '(ctx: RequestContext) => string | undefined' is not assignable to type '(ctx: RequestContext) => string'.
  Type 'string | undefined' is not assignable to type 'string'.
    Type 'undefined' is not assignable to type 'string'.
```

**When:** `spanName: (ctx) => ctx.route`.

**Why:** `ctx.route` is `string | undefined`: it is `undefined` on a request
no route matches. And the route already names the span once it matches.

**Fix:** name what routing has not matched from the path, or leave
`spanName` out:

```ts
telemetry({
	service: 'checkout',
	exporters: [consoleExporter()],
	spanName: (ctx) => `${ctx.request.method} unmatched`,
});
```

## Server log

### `[telemetry] export failed`

Followed by the exporter's error, such as
`OtlpUnreachableError: [telemetry] http://localhost:4318/v1/traces did not answer for traces after 3 attempt(s)`.

**When:** an exporter throws or rejects: a collector that is down, a wrong
endpoint, a refused key.

**Why:** `@softistx/telemetry` reports a failed export through
`onExportError`, which is `console.error` by default. The request it came
from was answered long before: an export never costs a request.

**Fix:** point the exporter at a collector that answers, and send the
failures where you want them:

```ts
telemetry({
	service: 'checkout',
	exporters: [otlpExporter({ endpoint: 'http://localhost:4318' })],
	onExportError: (failure) => metrics.increment('telemetry.export_failed', String(failure)),
});
```

## Missing signals

### Nothing is exported, or the last requests are missing

**When:** a script or a test exits right after its requests, or a server
is stopped, and the last spans and logs never reach the exporter — with
`consoleExporter()`, nothing is printed.

**Why:** the telemetry batches signals, and ships a batch when it is full
or a second after it started. A process that exits first loses it. The
middleware never closes the telemetry, not even one it built from `service`.

**Fix:** close it in `onStop`, which `listen`'s shutdown on `SIGTERM` awaits, and await
`close()` in a script or a test before reading what was exported:

```ts
const app = alxia()
	.use(tracing)
	.onStop(() => tracing.telemetry.close());

app.listen(3000); // on SIGTERM: the requests drain, then onStop closes the telemetry
```

### A log written in a route has no `traceId`, or never arrives

**When:** a span is exported for the request, but a `log.info` inside it
is missing, or arrives without `span`.

**Why:** the logger comes from another copy of `@softistx/telemetry` than the
one `@softistx/alxia-telemetry` uses: the request's span is held by one copy, and
the other cannot see it. It is a peer for that reason, and a second copy
appears when a package depends on a version the app's range does not
satisfy.

**Fix:** keep one copy, with a single range for every package that needs
it, and check:

```sh
bun pm ls --all | grep @softistx/telemetry@
```

### A log written outside a request never arrives

**When:** a log at start-up, in a job or a timer, or in a request `traced`
said no to, while the logs in traced requests arrive.

**Why:** the middleware was given an `instance`. It runs each traced request
inside that telemetry, but does not install it, so a logger with no request
around it finds none.

**Fix:** install the instance the whole process writes to:

```ts
const instance = createTelemetry('checkout', { exporters: [consoleExporter()] }).install();

alxia().use(telemetry({ instance }));
```

### Logs carry a `traceId`, but its span is never exported

**When:** a `sampler` such as `ratioSampler(0.1)` is set; most requests
have logs with a trace id that no span in the backend has.

**Why:** a sampler decides which traces keep their spans; logs are never
sampled. A sampled-out request still opens its span, so `span` is defined
in the route and the logs carry its ids, but the span is not exported.

**Fix:** that is sampling working. Raise the ratio, or sample nothing out:

```ts
telemetry({ service: 'checkout', sampler: alwaysSample, exporters: [consoleExporter()] });
```

### Spans stop arriving, and the app still answers

**When:** after `close()` on the middleware's telemetry — often a test that
closes it in one case and sends requests in the next.

**Why:** a closed telemetry takes nothing more, and the middleware keeps
writing to it; the requests are answered as usual.

**Fix:** build a middleware, with its own telemetry, per test:

```ts
const instance = createTelemetry('test', { exporters: [exporter] });
const app = alxia().use(telemetry({ instance }));
```

### No span for a WebSocket message

**When:** a route declared with `app.ws` has its upgrade's span, and
nothing for the messages that follow.

**Why:** the upgrade's span ends with its answer, as the socket would
otherwise keep it open for as long as it lives. A `ws: true` GraphQL
socket's operations get spans of their own
([the guide](guide.md#the-operations-of-a-socket)); a socket of your own
says nothing of its messages.

**Fix:** open a span for the work a message does, or report each
operation with core's `startOperation`:

```ts
app.ws('/rooms/:room', {}, {
	message: (socket, message) =>
		span('room.message', () => socket.send(String(message))),
});
```

### A request no route matched has no span, or a request has none at all

**When:** a 404 or a 405 is missing from your traces, or no request is.

**Why:** the span is opened by `use(telemetry(...))`, which runs on every
request the app takes, an unmatched one included. A request is missing when
`telemetry()` sits inside a `group` (it sees the group's routes and the
unmatched requests under its prefix, nothing else), when `traced` said no, or when another middleware
declared before it answered without calling `next()` (a preflight, a 401):
it is outside the span.

**Fix:** `use` it on the app, first:

```ts
const app = alxia()
	.use(telemetry({ service: 'checkout', exporters: [consoleExporter()] }))
	.use(bearer({ jwt }));
```

### The response has no `traceparent` header

**When:** a caller looks for the trace of the request it made.

**Why:** the middleware says `traceparent` back only with `traceResponse`, and
only on a request `traced` let through.

**Fix:**

```ts
telemetry({ service: 'checkout', exporters: [consoleExporter()], traceResponse: true });
```

## Unexpected spans

### `url.scheme` is `http` and `server.address` the internal host behind a TLS proxy

**When:** the app sits behind a TLS-terminating proxy and its spans say `http` and `app.internal`, not `https` and the public host.

**Why:** the span reads `originalUrl(ctx)`, which is the request's own URL until the app declares its proxies: a forwarded header from a connection that is not a trusted proxy is never believed.

**Fix:** declare the proxies, and have the outermost one overwrite `X-Forwarded-Proto` and `X-Forwarded-Host`:

```ts
import { alxia, trustProxy } from '@softistx/alxia';

const app = alxia({ proxy: trustProxy({ trusted: ['10.0.0.0/8'] }) }).use(
	telemetry({ service: 'orders' }),
);
```

### The span starts a new trace although the caller sent `traceparent`

**When:** the server span has no parent, and a trace id of its own.

**Why:** the header could not be read as a W3C `traceparent`: a header from
a stranger is not trusted, so a fresh trace starts.

**Fix:** send the header the caller's current span says, unchanged, in the
`00-<32 hex trace id>-<16 hex span id>-<2 hex flags>` form:

```ts
await fetch('https://checkout.example.com/orders/o-1', {
	headers: { traceparent: currentTraceparent() ?? '' },
});
```

### `spanName` only shows on requests no route matched

**When:** a `spanName` is set, and the matched requests are still named
`GET /orders/:id`.

**Why:** `spanName` is the name the span opens with. Once a route matches, the
span is renamed `"<METHOD> <route>"`, so a dashboard has one row per route.

**Fix:** to add to a routed span, set an attribute rather than the name:

```ts
app.get('/orders/:id', ({ params, span, reply }) => {
	span?.attribute('order.id', params.id);
	return reply(200, { id: params.id });
});
```

### A GraphQL span is named `POST /graphql`

**When:** the spans of a GraphQL endpoint all share one name, with no
`graphql.operation.name`.

**Why:** the name and attributes come from what `@softistx/alxia-graphql` reports when
it executes an operation. A request refused before it executes (a syntax
error, an invalid document) and an operation over `ws: true` report none;
neither does a `@softistx/alxia` or `@softistx/alxia-graphql` older than the one that
reports. A batched body is named `batch GetNotes,AddNote` and has no
`graphql.operation.type`: `batch` is not one of the convention's values.

**Fix:** none for a refused document. Otherwise update the packages
together, and give `telemetry()` to `use` before `graphql()`
([the guide](guide.md#a-graphql-operation)).

### A streamed request's span lasts as long as its stream

**When:** the span of a page streamed as it renders, or of an event
stream, lasts seconds or minutes, or ends only when the client closes the
tab, with an `http.response.aborted` event.

**Why:** a streamed body keeps the server span open until it has been
sent, so the span measures what the client received. An event stream
that never ends on its own ends its span when its client leaves; the
event says so, and the status stays `ok`: the server did nothing wrong.

**Fix:** none is needed. To keep an event stream out of a latency
dashboard, filter on its route, or leave it untraced:

```ts
app.use(telemetry({ service: 'checkout', exporters, traced: (ctx) => ctx.url.pathname !== '/events' }));
```

### A span has an exception, and its status is `ok`

**When:** a route throws, and the route boundary (an `HttpError`'s
status) answers with a `4xx`. An error-handling middleware
that catches it leaves the span `ok` with no exception at all.

**Why:** the error is recorded as the span's exception, but only a
`5xx`, or a streamed body that fails midway, makes a span an error: a
`400` the app chose to answer is the server working.

**Fix:** none needed. For an error that should mark the span, answer it
with a `5xx`, or let it throw to the `500`.
