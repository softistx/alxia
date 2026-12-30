# Receiving Clavix webhooks

Clavix tells an app when one of its users is deleted, disabled or enabled, or changes their profile or picture. The events are
[Standard Webhooks](https://www.standardwebhooks.com/): signed with an HMAC, delivered at least once, retried
after a failure. `@softistx/alxia-clavix/webhooks` is the receiver: it verifies the signature, drops repeats,
maps the Clavix `sub` to your user and calls the handler you wrote for the event. It needs
`@softistx/janus-webhooks` (an optional peer, used for the signature only).

```sh
bun add @softistx/janus-webhooks
```

## Wiring

```ts
import { alxia } from '@softistx/alxia';
import { clavixEnv } from '@softistx/alxia-clavix/env';
import { clavixWebhookRoute, clavixWebhooks } from '@softistx/alxia-clavix/webhooks';
import { redisWebhookDedupeStore, redisWebhookStatusOrderStore } from '@softistx/alxia-redis';
import { connectRedis } from '@softistx/redis';

// Your own lookups and effects, declared here so the example stands alone.
declare function findUserByClavixSub(sub: string): Promise<{ id: string } | undefined>;
declare function revokeSessions(userId: string): Promise<void>;
declare function eraseAccount(userId: string): Promise<void>;

const settings = clavixEnv();
const connection = await connectRedis(Bun.env['REDIS_URL'] ?? 'redis://localhost:6379');

const webhooks = clavixWebhooks({
	secretFile: settings.webhookSecretFile, // CLAVIX_WEBHOOK_SECRET_FILE
	dedupe: redisWebhookDedupeStore(connection.client, { name: 'clavix-webhooks' }),
	order: redisWebhookStatusOrderStore(connection.client, { name: 'clavix-status' }),
	resolve: async (sub) => (await findUserByClavixSub(sub)) ?? null,
	on: {
		'user.disabled': async ({ user }) => revokeSessions(user.id),
		'user.deleted': async ({ user }) => eraseAccount(user.id),
	},
});

alxia()
	.plugin(clavixWebhookRoute(webhooks)) // POST /webhooks/clavix
	.listen(3000);
```

`clavixWebhookRoute(webhooks, path?)` is an alxia plugin (the path defaults to `CLAVIX_WEBHOOK_PATH`,
`/webhooks/clavix`). Without alxia, `webhooks.handler(request)` is a `Request` in, `Response` out;
`webhooks.receive(request)` answers the status alone.

A bad inline `secret` throws when `clavixWebhooks` is called, not on the first delivery: see
[Troubleshooting](../troubleshooting.md#startup). A `secretFile` is read when the first request arrives (see
[The secret](#the-secret)), so the app starts before the file exists.

## Options

| Option | Default | What it does |
| --- | --- | --- |
| `secret` / `secretFile` | none, one of them is required | the `whsec_` signing secret, or both while Clavix rolls it; a file is read on the first request, see [The secret](#the-secret); refused when readable by group or others |
| `dedupe` | none, required | the `DedupeStore` of handled deliveries; `memoryDedupeStore()` for a spec or one instance, `redisWebhookDedupeStore` otherwise |
| `resolve` | none, required | the app's user whose primary Clavix identity is `sub`, or `null` |
| `on` | none, required | one handler per event type (`user.deleted`, `user.disabled`, `user.enabled`, `user.emailChanged`, `user.profileUpdated`, `user.avatarChanged`, `user.avatarRemoved`); an event with no handler is skipped with a 200 |
| `unlinked` | none | called on a `user.deleted` whose `sub` `resolve` answered `null` for: remove the link, not the account (see [The linked-identity rule](#the-linked-identity-rule)) |
| `order` | none | a `StatusOrderStore`: a stale `user.disabled` or `user.enabled` is skipped with a 200, one without a valid `timestamp` is a 400, and a deleted user stays deleted (see [Order](#order)) |
| `tolerance` | `300000` (5 minutes) | how old or new the signed timestamp may be, in milliseconds |
| `maxBytes` | `65536` | the largest body read; a longer one is a 413 |
| `dedupeTtlMs` | 7 days | how long a handled id is remembered; keep it longer than Clavix retries |
| `leaseMs` | 5 minutes | how long a running handler holds its id; past it another delivery may take over. Keep it above your slowest handler: past it, two deliveries for one user can overlap (no abort or renewal yet) |
| `onLog` | none | told of a failure, a skip or an ignored type; never given a secret or a body |

## Keeping the profile current

Three more events tell the app that what it stores about a user changed (for a changed e-mail, see below): `user.profileUpdated` (its
`event.fields` lists the changed profile field names, such as `givenName` or `locale`), `user.avatarChanged` and
`user.avatarRemoved`. Like the others they carry the user's identifiers only. An app that
[reads the profile live](machine-users.md#reading-the-profile-live-keeping-no-copy) keeps no copy, so these events
are optional: the handler only clears that user's cache entry.
They are not status events: `order` neither requires a `timestamp` for them nor records one, so they never make a
`user.disabled` look stale.

```ts
import { clavixWebhooks, memoryDedupeStore } from '@softistx/alxia-clavix/webhooks';

// Your own lookups and effects, declared here so the example stands alone.
declare function findUserByClavixSub(sub: string): Promise<{ id: string } | undefined>;
declare function forgetProfile(sub: string): void;

export const webhooks = clavixWebhooks({
	secret: 'whsec_replace_me',
	dedupe: memoryDedupeStore(),
	resolve: async (sub) => (await findUserByClavixSub(sub)) ?? null,
	on: {
		'user.profileUpdated': async ({ event }) => forgetProfile(event.sub),
		'user.avatarChanged': async ({ event }) => forgetProfile(event.sub),
		'user.avatarRemoved': async ({ event }) => forgetProfile(event.sub),
	},
});
```

## Following a changed e-mail

`user.emailChanged` tells an app that mirrors a user's address (a legacy account store, invitation matching) to
read it again. The body carries `event.sub` and the event time (`at`), never the address: read the current
`email` and `emailVerified` with [the machine client](machine-users.md), and match an invitation on a verified
address only. It is not a status event, so `order` does not compare it: since the handler reads the current value,
a delivery that arrives late cannot write an old address back.

```ts
import { clavixEnv } from '@softistx/alxia-clavix/env';
import { clavixMachine } from '@softistx/alxia-clavix/machine';
import { clavixWebhooks, memoryDedupeStore } from '@softistx/alxia-clavix/webhooks';

// Your own lookups and effects, declared here so the example stands alone.
declare function findUserByClavixSub(sub: string): Promise<{ id: string } | undefined>;
declare function saveEmail(userId: string, email: string, verified: boolean): Promise<void>;

const machine = clavixMachine.fromEnv(clavixEnv({ resource: true }));

export const webhooks = clavixWebhooks<{ id: string }>({
	secret: 'whsec_replace_me',
	dedupe: memoryDedupeStore(),
	resolve: async (sub) => (await findUserByClavixSub(sub)) ?? null,
	on: {
		'user.emailChanged': async ({ user, event }) => {
			const current = await machine.user({ id: event.sub });
			if (current) await saveEmail(user.id, current.email, current.emailVerified);
		},
	},
});
```

## What the receiver answers

| Status | When | Clavix then |
| --- | --- | --- |
| 200 | handled; a repeat of a handled delivery; a type the app does not handle; a `sub` that `resolve` answers `null` for; a stale status event skipped by `order` | stops |
| 400 | the body is not JSON, or not an event this receiver knows the shape of; with `order`, a `user.disabled` or `user.enabled` with no valid `timestamp` | stops retrying after its limit |
| 401 | the signature, its timestamp or a header is wrong | retries |
| 405 | not a POST (`allow: POST`) | n/a |
| 413 | the body is over `maxBytes` | retries |
| 500 | `resolve`, `unlinked` or a handler threw (the claim is released), the `secretFile` is there but unsafe or malformed, or the verification itself threw (reported through `onLog`) | retries |
| 503 | the same delivery is still being processed by another call, or the `secretFile` is missing, empty or a directory so far (`retry-after: 30`) | retries |

## The linked-identity rule

`resolve(sub, event)` returns the app's user whose **primary** Clavix identity is `sub`, or `null`. Answer
`null` for an unknown user, and for a `sub` that is only a linked, non-primary identity of a user: the
receiver then answers 200 and skips. Otherwise deleting a throw-away Clavix account someone once linked to
their real account would erase the real one. `resolve` throws when its store is down: the answer is a 500
and Clavix delivers again.

`resolve` stays a pure lookup: it never removes or changes anything. When a linked-only identity is deleted
in Clavix, the account stays but the link must go. Give `unlinked(event)` for that: it is called on a
`user.deleted` whose `sub` `resolve` answered `null` for (an unknown `sub` included, so make it idempotent),
inside the same dedupe claim and, with `order`, the same user lease, and a throw is a 500 that Clavix
retries. It is never called for a status event or for a user `resolve` found.

```ts
clavixWebhooks({
	// …
	resolve: async (sub) => (await users.findByPrimarySub(sub)) ?? null,
	unlinked: async ({ sub }) => users.removeLinkedIdentity(sub), // the account stays
	on: { 'user.deleted': async ({ user }) => users.erase(user.id) },
});
```

An `unlinked` hook alone is enough to be called: `on` need not hold a `user.deleted` handler.

## De-duplication

Delivery is at least once: a retry of a handled event must not run the handler twice. The `dedupe` option is
a `DedupeStore` with three calls, shared by every instance of the API, and the claim is owned:

- `claim(id, leaseMs)` is atomic: `{ status: 'new', token }` when this call owns the id, `processing` while
  another does, `done` once handled;
- `complete(id, token, ttlMs)` records the id as handled (default 7 days), only while `token` still owns it;
- `release(id, token)` frees the claim after a failure so the retry runs again, only while `token` still owns it.

A handler that outlives its lease cannot free or finish the claim of the call that took over. If `claim`
throws, the answer is a 500; if `complete` throws, the claim is released so the retry runs the handler again
(handlers are at-least-once: keep them idempotent).

`memoryDedupeStore()` is for specs and a single instance. With several instances use Redis, from
`@softistx/alxia-redis`:

```ts
import { redisWebhookDedupeStore } from '@softistx/alxia-redis';
import { connectRedis } from '@softistx/redis';

const connection = await connectRedis(Bun.env['REDIS_URL'] ?? 'redis://localhost:6379');

// Keys are <prefix>:<name>:<id>; one name per app or deployment.
export const dedupe = redisWebhookDedupeStore(connection.client, { name: 'clavix-webhooks' });
```

## Order

Deliveries may arrive out of order: a `user.enabled` sent before a `user.disabled` can land after it. The
`at` of the call is the time of the event, read from the body's `timestamp` (never the `webhook-timestamp`
header, which is signed again at every attempt).

Give `order` a `StatusOrderStore` and the receiver does the comparing: it keeps, per `sub`, the last `at` it
applied for `user.disabled` and `user.enabled`, and a delivery older than that is answered 200 without
calling `on`. With `order`, every event of a user (`user.deleted` included) holds a lease on the `sub` (a claim in the `dedupe` store) around the comparison, the
handler and the write of `at`, so two deliveries for one user never interleave: the second one waits with a 503
(`retry-after: 30`) and Clavix retries it. `memoryStatusOrderStore()` and `memoryDedupeStore()` are for specs and
one instance; with several instances, `order` needs a `dedupe` store shared by all of them
(`redisWebhookDedupeStore`) beside `redisWebhookStatusOrderStore` from `@softistx/alxia-redis`. A `user.deleted`
is never skipped as stale, but it takes the lease too, so a deletion never interleaves with a disable. A
handled `user.deleted` is also recorded as terminal (`setAt(sub, DELETED_AT)`, the latest instant a `Date`
holds, exported from `@softistx/alxia-clavix/webhooks`): every status event for that `sub` that arrives
later, whatever its timestamp, is answered 200 and skipped, so a late `user.enabled` cannot re-activate an
erased user. A custom store must keep instants as epoch milliseconds (or a `Date`), compare them numerically and hold
`DELETED_AT` (year 275760): ISO strings and date types capped at year 9999 do not qualify, since the
marker would sort below a real date or fail to store. The shipped stores do. With `order` a `user.disabled` or `user.enabled` with no valid `timestamp` is a 400
(Clavix always sends it) and is logged. Without `order`, deliveries are
applied as they come and `at` is yours to compare:

```ts
import type { ClavixWebhookCall } from '@softistx/alxia-clavix/webhooks';

declare const lastAppliedAt: Map<string, Date>; // your own record, per user
declare function disable(userId: string): Promise<void>;

export async function onDisabled({ user, at }: ClavixWebhookCall<{ id: string }>): Promise<void> {
	const last = lastAppliedAt.get(user.id);
	if (at !== undefined && last !== undefined && at < last) return; // a stale event
	await disable(user.id);
}
```

## The secret

`whsec_` secrets are the base64 of 24 to 64 bytes. Give `secret` (a string, or an array of two) or
`secretFile`, a file holding it (or both, separated by white space).

An inline `secret` is validated at construction. A `secretFile` is read lazily, when the first request
arrives, then kept, so the app starts before the file is mounted:

- while the file is missing, empty or a directory, the answer is a 503 with `retry-after: 30` and an `onLog`
  line (Clavix retries), and the next request reads it again;
- a file that is there but readable by group or others (`chmod 600`), not a regular file, or holding a value
  that is not a valid `whsec_` secret is a 500 with an `onLog` line naming the problem (never the value),
  and is read again on the next request.

While Clavix rolls the secret, the old and
the new one are both accepted: give both, then drop the old one once the roll is done. Each inline secret is checked
when the receiver is made: a value that is not a valid `whsec_` secret throws then, naming its position.

## Upgrading from a hand-written receiver

The stores use their own Redis keys (`redisWebhookDedupeStore`'s `name`, `redisWebhookStatusOrderStore`'s
`name`). The keys of the receiver you replace are not read, so right after the switch a delivery that the old
receiver already handled is handled once more, and the last status instant per user starts empty. Either keep
the old receiver's dedupe window in mind (the longest Clavix retry, a few days) and accept one replay window
of idempotent handlers, or leave the old receiver in place until its keys expire.

`redisWebhookDedupeStore` and `redisWebhookStatusOrderStore` take Bun's `RedisClient` itself or an
`@softistx/redis` handle (`connection.client`), not an object that spreads or wraps the client: a wrapper
built with `{ ...client }` loses the client's methods and fails at its first call.
