# Troubleshooting

- [`404 / no version matching, or 401 from npm.softistx.com`](#404--no-version-matching-or-401-from-npmsoftistxcom)
- [`Transaction numbers are only allowed on a replica set member or mongos`](#transaction-numbers-are-only-allowed-on-a-replica-set-member-or-mongos)
- [`emit("x") needs the handle of a transaction`](#emitx-needs-the-handle-of-a-transaction)
- [`"x" is not in any module's emits`](#x-is-not-in-any-modules-emits)
- [`the payload of "x" is not JSON data`](#the-payload-of-x-is-not-json-data)
- [`module "m" subscribes to "x", which no module in the registry emits`](#module-m-subscribes-to-x-which-no-module-in-the-registry-emits)
- [`the registry lacks eventsModule`](#the-registry-lacks-eventsmodule)
- [`module "m" emits "x", which is not <module>.<entity>.<verb> in lower case`](#module-m-emits-x-which-is-not-moduleentityverb-in-lower-case)
- [`module "m" emits "x", whose first segment is not its own name`](#module-m-emits-x-whose-first-segment-is-not-its-own-name)
- [`event type "x" is declared by two modules`](#event-type-x-is-declared-by-two-modules)
- [`the outbox of tenant "x" holds event … of tenant "y"`](#the-outbox-of-tenant-x-holds-event--of-tenant-y)
- [`this needs the bound events.<module> queues`](#this-needs-the-bound-eventsmodule-queues)
- [`module "m" has no subscriber for "x" in this process's registry`](#module-m-has-no-subscriber-for-x-in-this-processs-registry)
- [`module "m" has subscribers but no queue`](#module-m-has-subscribers-but-no-queue)
- [`collection "_outbox" of module "events" is not wired in the tenant database`](#collection-_outbox-of-module-events-is-not-wired-in-the-tenant-database)
- [`drain still found events after 100 rounds`](#drain-still-found-events-after-100-rounds)
- [Events stay pending](#events-stay-pending)
- [A subscriber ran twice](#a-subscriber-ran-twice)

## `404 / no version matching, or 401 from npm.softistx.com`

**When:** `bun add` or `bun install` of `@softistx/mongo` or `@softistx/redis`: against npmjs with a range older than the versions below (404 / no version matching), or through a leftover `@softistx` scope entry pointing at `npm.softistx.com` without its read token (401).

**Why:** `@softistx/mongo` before 0.30.1 was never published on npmjs, which is the only registry of `@softistx`. `@softistx/redis` before 0.21.1 was not either: the peer ranges reach down to 0.27 and 0.14. The 401 comes from `npm.softistx.com` itself, which apps no longer hold a token for.

**Fix:** drop the `@softistx` scope entry from `bunfig.toml` (or `.npmrc`) and bump to `@softistx/mongo` `^0.30.1` and `@softistx/redis` `^0.24.0`.

## `Transaction numbers are only allowed on a replica set member or mongos`

**When:** the first `mongo.transaction(...)` of a domain write that emits, or
`drain`/a worker delivering an event, against a standalone `mongod`.

**Why:** the outbox is only atomic with the change because both are written in
one MongoDB transaction, and MongoDB runs transactions only on a replica set.
There is no mode of this package without them.

**Fix:** run MongoDB as a replica set, even a single node. In Docker,
`mongod --replSet rs0`, then `rs.initiate()` once. In specs,
`MongoMemoryReplSet.create({ replSet: { count: 1 } })` from
`mongodb-memory-server-core`, and connect with its `getUri()`.

## `emit("x") needs the handle of a transaction`

`EventsError` `events.no-transaction`.

**When:** `events.emit` is given `scope.mongo` instead of the `tx` of a
`mongo.transaction(async (tx) => ...)`.

**Why:** an event written outside the transaction of its change could be kept
while the change rolls back, or the other way round.

**Fix:**

```ts
await scope.mongo.transaction(async (tx) => {
	await tx.db.orders.create({ label: 'a' });
	await events.emit({ tenant: scope.tenant, mongo: tx }, event);
});
```

If the event has no change to go with it, pass `{ standalone: true }`.

## `"x" is not in any module's emits`

`EventsError` `events.undeclared-type`. Add the type to the `emits` of the module that
owns it, in the registry the store and `createEvents` share.

## `the payload of "x" is not JSON data`

`EventsError` `events.invalid-payload`. The payload holds a `Date`, an `ObjectId`, a
`Map` or a class instance, which a queue would turn into something else. Send
`date.toISOString()` and `id.toHexString()`.

## `module "m" subscribes to "x", which no module in the registry emits`

`EventsError` `events.unknown-subscription`, at boot. The type is misspelled, or the
emitting module is not in the registry. Register it, or fix the key of
`subscribers`.

## `module "m" emits "x", which is not <module>.<entity>.<verb> in lower case`

`EventsError` `events.invalid-type`, at boot. Rename the type (`shop.order.placed`).

## `module "m" emits "x", whose first segment is not its own name`

`EventsError` `events.foreign-type`, at boot. `module "a" emits "b.order.placed"`: a module emits only the types it owns (`a.…`), so move the entry to `b`. When the message adds that the module name is not lower case, the name itself is the cause: the type's first segment is always lower case, so rename the module to `[a-z][a-z0-9_-]*`.

## `event type "x" is declared by two modules`

A `ModuleGraphError` (`modules.duplicate-declaration`) from `@softistx/alxia-modules`, not an `EventsError`. A type has one owner; keep it in one module's `emits`.

## `the outbox of tenant "x" holds event … of tenant "y"`

`EventsError` `events.tenant-mismatch`, at run time (at `drain` or in the relay's `onError`). A worker throws the sibling `job … is for tenant "x" but carries an event of tenant "y"`. An `_outbox` row or a job names a tenant other than the database or job it was found in. The row is refused and stays pending, so that tenant's later events wait behind it (rows are dispatched in `_id` order) until it is dealt with. Find how it got there (a copied database, a hand-written row), then delete or correct the row; the next tick resumes.

## `the registry lacks eventsModule`

`EventsError` `events.module-missing`. Add `eventsModule` to the list given to the
tenant store (`modules`): it owns `_outbox` and `_inbox`.

## `module "m" has subscribers but no queue`

`EventsError` `events.missing-queue`. `queues` is given but has no entry for a module
that subscribes. Add `{ m: bindQueue(client, eventsQueue('m')) }`. The error
is also thrown by `relay()`, `work()` and `deadLetters()` when `queues` was not
given at all; `drain()` needs none.

## `this needs the bound events.<module> queues`

`EventsError` `events.missing-queue`, from `relay()`, `work()` or `deadLetters()` when `createEvents` was built without `queues`. Pass `{ queues }` (see the entry below). `drain()` needs none.

## `module "m" has no subscriber for "x" in this process's registry`

`EventsError` `events.unknown-subscription`, thrown in a worker. The job came from a process whose registry has a subscriber the worker's registry lacks (an older or different deploy). Deploy workers with the registry of the emitter; the job is retried and lands in the dead letters until then.

## `collection "_outbox" of module "events" is not wired in the tenant database`

A `ModuleWiringError` (`tenancy.module-wiring`) from `@softistx/alxia-tenancy`. The tenant databases were wired
with collections that do not include the registry's. Build the wiring from the
registry (`collectionsOf(modules)` of `@softistx/alxia-modules`) so `_outbox` and
`_inbox` are in it.

## `drain still found events after 100 rounds`

`EventsError` `events.drain-diverged`. A subscriber emits an event that, through its
own subscriber, emits again. Break the loop, or test it with the relay.

## Events stay pending

Events with `dispatchedAt: null` are not being relayed. Check, in order:
a relay is started in some process (`relay.start()`, or a worker calling
`relay.tick()`); Redis is reachable; the `onError` of the relay, which reports
a failed `queue.add` (the tenant's pass stops at the failing event, so later
events wait behind it); and that `tick()` returns `leader: true` in one
process, since a stale `lock:events:relay` Redis key (the `lockKey` option, prefixed with `lock:`) holds the lock for at most the
`lockTtl`.

## A subscriber ran twice

Delivery is at least once. The database effects written through
`context.mongo` apply once, because the `_inbox` row commits with them. An
effect outside the database (a mail, an HTTP call) is repeated when the
subscriber throws after making it, or when the job is retried. Make it
idempotent, or enqueue it with a deterministic job id.
