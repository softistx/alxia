# Receiving Clavix webhooks

Clavix tells an app when one of its users is deleted, disabled or enabled. The events are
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
import { clavixWebhookRoute, clavixWebhooks, memoryDedupeStore } from '@softistx/alxia-clavix/webhooks';

const settings = clavixEnv();

const webhooks = clavixWebhooks({
	secretFile: settings.webhookSecretFile, // CLAVIX_WEBHOOK_SECRET_FILE
	dedupe: memoryDedupeStore(), // one instance only; see "De-duplication"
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

## What the receiver answers

| Status | When | Clavix then |
| --- | --- | --- |
| 200 | handled; a repeat of a handled delivery; a type the app does not handle; a `sub` that `resolve` answers `null` for | stops |
| 400 | the body is not JSON, or not an event this receiver knows the shape of | stops retrying after its limit |
| 401 | the signature, its timestamp or a header is wrong | retries |
| 405 | not a POST (`allow: POST`) | n/a |
| 413 | the body is over `maxBytes` (default 64 KiB) | retries |
| 500 | `resolve` or a handler threw (the claim is released) | retries |
| 503 | the same delivery is still being processed by another call (`retry-after: 30`) | retries |

## The linked-identity rule

`resolve(sub, event)` returns the app's user whose **primary** Clavix identity is `sub`, or `null`. Answer
`null` for an unknown user, and for a `sub` that is only a linked, non-primary identity of a user: the
receiver then answers 200 and skips. Otherwise deleting a throw-away Clavix account someone once linked to
their real account would erase the real one. `resolve` throws when its store is down: the answer is a 500
and Clavix delivers again.

## De-duplication

Delivery is at least once: a retry of a handled event must not run the handler twice. The `dedupe` option is
a `DedupeStore` with three calls, shared by every instance of the API:

- `claim(id, leaseMs)` is atomic: `new` when this call owns the id, `processing` while another does,
  `done` once handled;
- `complete(id, ttlMs)` records the id as handled (default 7 days);
- `release(id)` frees the claim after a failure so the retry runs again.

`memoryDedupeStore()` is for specs and a single instance. With several instances use Redis:

```ts
import type { DedupeStore } from '@softistx/alxia-clavix/webhooks';
import type { RedisClient } from '@softistx/redis';

export const redisDedupeStore = (redis: RedisClient, prefix = 'clavix:wh:'): DedupeStore => ({
	async claim(id, leaseMs) {
		const claimed = await redis.set(`${prefix}${id}`, 'processing', { NX: true, PX: leaseMs });
		if (claimed !== null) return 'new';
		return (await redis.get(`${prefix}${id}`)) === 'done' ? 'done' : 'processing';
	},
	async complete(id, ttlMs) {
		await redis.set(`${prefix}${id}`, 'done', { PX: ttlMs });
	},
	async release(id) {
		await redis.del(`${prefix}${id}`);
	},
});
```

## Order

Deliveries may arrive out of order. The `at` of the call is the time of the event, read from the body's
`timestamp` (never the `webhook-timestamp` header, which is signed again at every attempt). Keep the last
`at` you applied per user and ignore an older `user.enabled` after a newer `user.disabled`. The receiver
holds no such state itself.

## The secret

`whsec_` secrets are the base64 of 24 to 64 bytes. Give `secret` (a string, or an array of two) or
`secretFile`, a file holding it (or both, separated by white space), read once at construction and refused
when missing, empty or readable by group or others (`chmod 600`). While Clavix rolls the secret, the old and
the new one are both accepted: give both, then drop the old one once the roll is done.
