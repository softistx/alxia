# Guide

## What one submission goes through

`handleInquiry({ kind, data }, ctx)` runs these steps in order and stops at
the first refusal:

1. `kind` is `demo` or `contact`, and `data` is an object, else `invalid`.
2. **Honeypot.** If the field named `ctx.honeypot` (`website` by default) holds
   text, the answer is `{ ok: true }` and nothing else happens. It comes before
   validation so a bot learns nothing from the refusals.
3. **Validation** with the kind's zod schema, the demo one held to the codes of
   `ctx.sizes` when given. A refusal lists each field and zod's issue code. The
   captcha token is not spent.
4. **Captcha.** `@softistx/captcha`'s `verify` with `scope` set to the kind, so
   a challenge issued for the demo form does not pass on the contact form.
5. **Rate limit** per `ctx.address`.
6. **Operator mail.** A failure answers `send-failed`.
7. **Acknowledgment** to the requester, at most once per address per hour.
   Its failure never fails the submission.

## The context

Every port is passed in; the package defaults none of them.

```ts
// file: app/context.ts
import { memoryReplayStore } from '@softistx/captcha';
import { createMemoryMailer } from '@softistx/mail';
import { RedisClient } from 'bun';
import type { InquiryContext } from '@softistx/alxia-inquiry';

// The long-lived ports, built once.
export const ports = {
	appName: 'Acme',
	to: 'hello@acme.example',
	mailer: createMemoryMailer(),
	redis: new RedisClient('redis://127.0.0.1:6379'),
	replayStore: memoryReplayStore(),
	captchaSecret: 'a-secret-of-at-least-16-bytes',
	now: Date.now,
	rateLimit: { limit: 5, perMs: 10 * 60_000 },
} satisfies Omit<InquiryContext, 'address'>;

// The context of one request: the address is the client's, never a constant,
// or every visitor shares one rate-limit bucket.
export const contextFor = (request: Request): InquiryContext => ({
	...ports,
	address: request.headers.get('x-real-ip') ?? 'unknown',
});
```

- `address` is the client's address as your proxy-aware request gives it. It is
  only a Redis key; it is never logged or mailed.
- `memoryReplayStore` is for one process. Use `redisReplayStore(redis)` from
  `@softistx/captcha-redis` behind several.
- `from` may be left out when the mailer has a default sender.

## Sizes

A demo request's `size` is one of `1-10`, `11-50`, `51-200`, `201-1000` and
`1000+`, shown as it is under `Taille` in the operator mail. `ctx.sizes`
replaces both:

```ts
// file: app/sizes.ts
import type { InquirySizes } from '@softistx/alxia-inquiry';

export const sizes: InquirySizes = {
	label: 'Lits',
	options: { small: 'Moins de 50', medium: '50 à 199', large: '200 et plus' },
};
```

- The keys of `options` are the accepted values of `size`. Anything else, a
  default code or a wording included, answers `invalid` on `size` with
  `invalid_value`.
- The operator reads `label` and the wording, escaped like every other value.
  The mail is in French whatever the page's `language`, so there is one wording
  per code. The acknowledgment never mentions the size.
- An empty `options` throws a `TypeError` on a demo submission: no visitor could
  pass it. The contact form ignores `sizes`.
- The page must post these codes. `@softistx/material`'s `InquiryForm` types its
  `sizeOptions` values as the five default codes: with it, keep those codes as
  keys and reword them on both sides.
- `demoSchema` and `DemoInquiry` describe the default codes only.

## Rate limit

Five sends per ten minutes per address by default, counted with
`@softistx/redis`'s token bucket (key `inquiry:<address>`), shared by every
process. A refusal carries `retryAfterMs`: show it as a wait, and send an
HTTP `Retry-After` of `ceil(retryAfterMs / 1000)` if your route answers one.

The limit is checked after the captcha, so a refused captcha counts nothing,
and a rate-limited submission has spent its token: fetch a new challenge.
Invalid payloads are refused before the captcha and are not counted; put your
own request limit in front if that matters. The key holds a hash of the
address, not the address.

**When Redis fails.** `rateLimitFailure: 'closed'` (the default) answers
`send-failed`: a form that cannot be limited is a mail bomb. `'open'` lets the
submission through unlimited; choose it only if losing a lead matters more than
abuse. `ctx.onError('rate-limit', error)` is called either way. The captcha
replay store and the acknowledgment key use the same Redis, so a Redis outage
usually fails the form whatever you choose.

**Restricted Redis users.** The package writes `inquiry:<address>` (rate
limit) and `inquiry:ack:<id>` (acknowledgment). Under an ACL user limited to a
key pattern such as `~my-app:*`, set `redisPrefix: 'my-app'`: the keys become
`my-app:inquiry:<address>` and `my-app:inquiry:ack:<id>`. Without it the keys
are unchanged. The captcha replay store keeps its own keys: give
`redisReplayStore` its own prefix too.

## Mail

The operator mail goes to `ctx.to` with the requester as `Reply-To`, a plain
text part and an HTML part, every value escaped. Its `idempotencyKey` is a hash
of the kind and the captcha token, so a retry of the same submission by a
mailer or a queue is sent once. Names with control characters are refused at
validation, so no field can add a header.

The acknowledgment is claimed in Redis with `SET key 1 NX PX 3600000` (the
key is a hash of the lowercased address, nothing readable) after the operator
mail succeeded. If its send fails the claim is released so a later submission
can try again. It carries a neutral greeting and never the requester's name or
message: the address is not proven yet, so the mail must not carry text the
visitor chose.

## Logs

The package logs nothing. `ctx.onError(stage, error)` receives swallowed
errors (`'rate-limit'`, `'operator-mail'`, `'ack-mail'`, `'ack-claim'`) as the
mailer or Redis raised them; such an error may carry provider detail such as a
recipient, so log its `name` and `stage`, not its message. The package never
passes the submission's fields.

## In a React Router app

```ts
// file: app/routes/demo.server.ts
import { handleInquiry, inquiryChallenge, inquiryDataOf } from '@softistx/alxia-inquiry';
import { contextFor } from '../context';

export const loader = ({ request }: { request: Request }) => inquiryChallenge('demo', contextFor(request));

export async function action({ request }: { request: Request }) {
	const result = await handleInquiry({ kind: 'demo', data: inquiryDataOf(await request.formData()) }, contextFor(request));
	return Response.json(result, { status: result.ok ? 200 : result.code === 'rate-limited' ? 429 : result.code === 'send-failed' ? 502 : 400 });
}
```

Fetch a new challenge after every submission: a challenge is single use.

## Testing

Use `createMemoryMailer()` from `@softistx/mail`, `memoryReplayStore()` and a
throwaway Redis. A challenge made with `inquiryChallenge(kind, { captchaSecret,
now, difficulty: 0 })` is solved by any nonce, which keeps proof of work out
of your specs.
