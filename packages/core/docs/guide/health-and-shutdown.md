# Health and shutdown

This page covers running an app under a supervisor — Kubernetes, a
container platform, systemd: the liveness and readiness probes of
`health()`, and the graceful shutdown `listen` runs on `SIGTERM` and
`SIGINT`.

```ts
import { alxia, health } from '@softistx/alxia';

const app = alxia()
	.plugin(health({
		checks: {
			redis: () => redis.ping(),
			db: () => sql`select 1`,
		},
	}))
	.use(bearer({ jwt })) // after the probes: they need no token
	.get('/me', ({ user, reply }) => reply(200, user))
	.onStop(() => sql.end());

app.listen({ port: 3000 });
// GET /health → 200 { status: 'ok' }
// GET /ready  → 200 { status: 'ok', checks: {} }; in dev, each check: { redis: { status: 'ok', duration: 1 }, … }
// SIGTERM     → /ready 503, the requests in flight finish, sql.end(), exit 0
```

## `health(options?)`

```ts
function health(options?: HealthOptions): Alxia<Empty, ''>;
```

A plugin app, given to `app.plugin`, with two `GET` routes (and their
`HEAD`), or the first alone under `ready: false`:

| Route | Answers |
| --- | --- |
| `GET /health`, liveness | 200 `{ status: 'ok' }` while the process is up, shutting down included: a failing liveness probe restarts the process, which a shutdown must not cause |
| `GET /ready`, readiness | 200 `{ status: 'ok', checks }` when every check passes; 503 `{ status: 'down', checks }` when one fails — `checks` empty unless `details`; 503 `{ status: 'shutting_down', checks: {} }` from the moment the app starts shutting down, without running a check |

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `checks` | `Record<string, () => unknown>` | none | the dependencies readiness checks, by name |
| `path` | `RoutePath` | `/health` | where liveness answers |
| `readyPath` | `RoutePath` | `/ready` | where readiness answers |
| `timeout` | `number` | `1000` | how long each check may take, in milliseconds |
| `cache` | `number` | `1000` | how long a readiness report is kept, in milliseconds; `0` runs the checks on every probe |
| `format` | `'json' \| 'text'` | `'json'` | how the probes answer: `{ status }` as JSON, or the word `ok` (`unavailable` for a 503) as `text/plain`, always `no-store` |
| `ready` | `boolean` | `true` | `false` mounts liveness alone, without `/ready` |
| `live` | `() => unknown` | none | a check the liveness probe runs on each request, within `timeout`: 503 `{ status: 'down' }` when it returns `false`, throws, rejects or is late; `undefined` counts as healthy. Run on each probe, a run still pending being joined; its error is not logged |
| `details` | `boolean` | the serving app's `dev` | whether `/ready` names each check, with its status, duration and reason; hidden, `checks` is `{}` |

A check **passes** when it returns or resolves, and **fails** when it
throws, rejects, returns `false` or outlasts `timeout`. Every check runs
at once, so readiness takes as long as the slowest. A check that outlasted
`timeout` and is still running is not started again by the next probe:
that probe waits for the same run, within its own `timeout`, so a hung
dependency never piles up calls. With `details` — in dev, by default —
each result says how long it took, and why it is down:

```json
{
	"status": "down",
	"checks": {
		"redis": { "status": "ok", "duration": 1 },
		"db": { "status": "down", "duration": 1000, "reason": "timeout" }
	}
}
```

`reason` is `timeout` or `failed`, never the error's message, which may
name a host or a credential: the probe is often reachable from outside.
For the same reason the names and durations are hidden outside dev,
`{ "status": "down", "checks": {} }`: give `details: true` to show them
to a probe you trust, `details: false` to hide them in dev too.
Every probe answer carries `Cache-Control: no-store`.

**The report is cached.** A probe every second from three replicas of a
load balancer would otherwise run every check three times a second; the
report is kept for `cache` milliseconds once made, and the probes that
ask while it is being made share it. Keep `timeout` below the probe's
own timeout (Kubernetes' default is 1 second).

### Text, and liveness alone

```ts
import { alxia, health } from '@softistx/alxia';

const database = { ping: async () => true }; // your dependency

const app = alxia().plugin(
	health({
		format: 'text', // `ok` / `unavailable` as text/plain
		ready: false, // GET /health alone, no /ready
		live: () => database.ping(), // 503 when it fails
	}),
);
// GET /health → 200 ok, or 503 unavailable
```

### Where to mount it

`health()` declares routes, so the middlewares given to `use` before it
run on them. Mount it **first**, before a guard — a probe carries no
credentials — and before what should not see probes:

```ts
const app = alxia()
	.use(logger({ skip: (_request, url) => url.pathname === '/health' || url.pathname === '/ready' }))
	.plugin(health({ checks }))
	.use(bearer({ jwt }));
```

`@softistx/alxia-logger`'s `skip` keeps the probes out of the log: every probe,
every second, would be most of it.

### `matchesSpec` and `isHealthRoute`

The probes are no operation of the OpenAPI document, and
`@softistx/alxia-openapi`'s `matchesSpec` leaves them out by itself, wherever they
are mounted: nothing to `exclude`. It tells them apart with
`isHealthRoute`, which tells `health()`'s routes from any other, whatever
their path — for a check of your own over `app.routes`:

```ts
import { isHealthRoute } from '@softistx/alxia';

const documented = app.routes.filter((route) => !isHealthRoute(route));
```

### Kubernetes

```yaml
livenessProbe:
  httpGet: { path: /health, port: 3000 }
readinessProbe:
  httpGet: { path: /ready, port: 3000 }
  periodSeconds: 5
terminationGracePeriodSeconds: 15 # more than shutdownTimeout
```

## Graceful shutdown

`listen` handles `SIGTERM` and `SIGINT`: the app shuts down, then the
process exits — 0, or 1 when an `onStop` hook throws or outlasts
`stopTimeout`, the error printed.
`app.stop()` runs the same shutdown without exiting. In order:

1. **Readiness turns 503**, and `shutdownSignal(ctx)` aborts: every stream
   of server-sent events a route replies with ends, and so does every
   `@softistx/alxia-graphql` subscription.
2. **New connections are refused.**
3. **Every open socket is closed** with 1001, going away.
4. **The requests in flight finish**, for `shutdownTimeout` milliseconds
   at most; past it, their connections are closed.
5. **Every `onStop` hook runs**, each awaited in turn: close a pool, flush
   a queue — for `stopTimeout` milliseconds in all. Past it, the hook still
   running is logged by name, the ones after it are not run, and the
   shutdown fails: a hung hook never keeps the process alive.
6. The process exits (on a signal only), unless `exit: false` or another
   listener for the signal is installed.

A second signal while the app drains exits at once, with 1, when alxia owns
the exit: a `Ctrl-C` pressed twice does not wait. Under `exit: false` or a
listener of the process's own, alxia leaves it to the host. The `onStop` hooks run once per `listen`: a
second `stop()` returns the first one's promise. `listen()` on an app that
already listens throws, `listen(): the app already listens on <url>; stop()
it first`, rather than start a second server and lose the first.

| `listen` option | Type | Default | Effect |
| --- | --- | --- | --- |
| `shutdownTimeout` | `number` | `10000` | how long the requests in flight have to finish, in milliseconds |
| `stopTimeout` | `number` | `5000` | how long the `onStop` hooks have, in all, in milliseconds |
| `signals` | `NodeJS.Signals[] \| false` | `['SIGINT', 'SIGTERM']` | the signals that shut the app down; `false` installs none |
| `exit` | `boolean` | `true` | whether the process exits once a signal shut the app down; `false` never calls `process.exit` |

```ts
app.listen({ port: 3000, shutdownTimeout: 25_000, stopTimeout: 5_000 });
```

The handlers are installed before `listen` returns, so a supervisor that
signals as soon as it reads that the app listens finds them in place.
One handler per signal serves every app of the process, however many
`listen`.

### A process that handles its signals itself

Cleanup belongs in `onStop`. When the process has a listener of its own
for the signal, `listen` shuts its apps down and does not exit: your
handler finishes, and exits when it decides. `exit: false` says the same
for a host whose exit is somewhere else:

```ts
app.listen({ port: 3000, exit: false });

process.on('SIGTERM', async () => {
	await app.stop(); // the shutdown the signal started: the same promise
	await report.flush();
	process.exit(0);
});
```

To keep the signals yours altogether, turn them off and call `stop()`:

```ts
app.listen({ port: 3000, signals: false });

process.on('SIGTERM', async () => {
	await app.stop(); // the same graceful shutdown
	await report.flush();
	process.exit(0);
});
```

`stop()` called again while the shutdown runs returns the same promise;
`stop(true)` closes the connections in flight at once.

### A long response: `shutdownSignal(ctx)`

A response that never ends by itself — a long poll, a body streamed by
hand — holds the drain until `shutdownTimeout`. End it on
`shutdownSignal(ctx)`, an `AbortSignal` aborted as soon as the shutdown
starts:

```ts
import { shutdownSignal } from '@softistx/alxia';

app.get('/poll', async (ctx) => {
	const update = await Promise.race([
		nextUpdate(),
		new Promise((resolve) => shutdownSignal(ctx).addEventListener('abort', () => resolve(null))),
	]);
	return ctx.reply(200, { update });
});
```

A new `listen` after a `stop()` starts afresh: readiness answers again,
and a new signal is given to the requests.

### GraphQL

An `@softistx/alxia-graphql` endpoint drains like any route: a query or a mutation
in flight is answered, and a subscription over server-sent events is
ended when the shutdown starts — graxia's stream is cancelled, as when the
client leaves, and the client reads the end of the stream and reconnects
to another instance. `health()` mounts beside it.

### `@softistx/alxia-react-router`

`createServer({ health })` mounts `health({ format: 'text', ready: false })`
first of all, for a liveness probe that needs no session. `createServer()`'s `start`, what `bun build/server/index.js` runs, calls
`listen`: the same shutdown, with `listen: { shutdownTimeout }` among its
options.

## See also

- [Serving](serving.md): `listen`'s other options, `fetch` for tests.
- [Hooks](hooks.md#onstart-and-onstop): `onStart` and `onStop`.
- [Troubleshooting](../troubleshooting.md): a 503 from `/ready`, a
  shutdown that takes 10 seconds.
