# Adapters and specs with servers

## Adapters to the nxgt suite

An integration with something the nxgt suite already does — telemetry,
Redis, identities — is an adapter over the nxgt package, never a second
implementation: `@softistx/alxia-telemetry` is `@softistx/telemetry`, `@softistx/alxia-redis` is
`@softistx/redis`, `@softistx/alxia-janus` is `@softistx/janus`, `@softistx/alxia-di` is `@softistx/di`. The
nxgt package is a peer. Where the suite has a Hono adapter, the alxia one
mirrors it — `@nxgt/telemetry-hono`, `@softistx/janus-hono`, `@nxgt/di-hono` — and the table
in `duplication.md` records what is kept twice.

- **Bun 1.4.4.** `@softistx/redis` needs Bun 1.4's `RedisClient`; the
  repository pins the version nxgt does.
- **A Container shared by forks.** A fork runs its base's `onStop` once of
  its own, so a base whose `onStop` disposes of a Container breaks every
  other fork still serving from it: their next request rejects with
  `DI_CONTAINER_DISPOSED`. `@softistx/alxia-di`'s `deps.lifecycle` keeps the server
  each app started (`onStart`'s argument) in a Set held per Container (a
  module-level WeakMap, so every `di()` over one Container shares it), and
  disposes of the Container when the server `onStop` is given empties it;
  `undefined`, a `stop()` of an app that never listened, or a server not in
  the Set, stops nothing (`lifecycle.spec.ts`: an unstarted fork stopped
  while another serves, two started forks stopped in either order, two
  `di()` over one Container, the plugin given twice, a stop before listen, a
  restart). Never dispose of a shared Container in a plain `onStop`.
  `init()` is the app's, before `listen()`, never in `onStart`, which is not
  awaited.
- **PostgreSQL in the specs.** `@softistx/alxia-operators`'s run against
  `$SQL_TEST_URL` (else the default of `@softistx/sql/testing`), one database per
  setup, with a role that may create databases. They fail, not skip, without it.
  CI starts one with `.github/actions/postgres`.
- **Redis in the specs.** `@softistx/alxia-redis`'s run against `$REDIS_URL`, or a
  `redis-server` from `$PATH` they start on a free port. CI runs a Redis
  service container and sets `REDIS_URL`. A spec never skips for want of
  Redis: it fails, saying so.
