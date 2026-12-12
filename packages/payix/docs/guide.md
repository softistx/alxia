# Guide

## The flow

1. Your server creates a payment intent with an idempotency key and gets a
   `checkoutUrl`.
2. The payer is sent to `checkoutUrl` (Payix's hosted page) and pays with the
   mobile money operator; then returns to your `returnUrl`.
3. Payix posts signed events to your webhook URL. The truth of a payment is the
   `payment_intent.succeeded` event (or `getPaymentIntent`), never the return
   visit.

## Authentication

Payix takes a bearer machine token. `tokenSource` is called for each request
and may be async, so give it a function over a caching token source:

```ts
import { tokenSource } from '@softistx/alxia-clavix/machine';

const tokens = tokenSource({ origin, audience, clientId, clientSecretFile, scope });
const payix = createPayixClient({ baseUrl, tokenSource: async () => (await tokens.get()).value });
```

## Idempotency

Every create and refund needs a key you derive from your own operation (the
order id, not a random value per attempt). The same key with the same request
replays the first answer (status 200 instead of 201); the same key with a
different request fails with `idempotency-conflict` (409). A refund's key is
scoped to its payment.

## Amounts and fields

- `amount`: whole francs, 1 to 2 147 483 647. `currency`: `XAF` (the default).
- `reference`: 1 to 128 characters. `description`: up to 500.
- `returnUrl`: an absolute https URL (http for localhost only), no credentials.
- `metadata`: up to 20 string entries, keys of 1 to 40 characters, values up to 500.
- A refund's `reason` is required. `amount` left out refunds all that is still refundable.

## Webhooks

Event types: `payment_intent.created`, `.processing`, `.succeeded`, `.failed`,
`.expired`, `payment_attempt.failed`, `refund.created`, `.succeeded`, `.failed`.
The body is `{ id, type, created, data }`.

`verifyPayixWebhook` reads `Payix-Timestamp` and `Payix-Signature`
(`v1=<hex HMAC-SHA256 of "${timestamp}.${rawBody}">`, keyed by the whole
`whsec_…` string), compares in constant time with WebCrypto, and refuses a
timestamp outside `toleranceSeconds` (300). Pass the raw bytes you received:
re-serialised JSON changes them and the signature fails. Answer with a 2xx
within 10 seconds; any other answer is retried up to 8 times. Keep a store of
handled `event.id` values and skip the ones you saw.

Rotating the secret: Payix may send several `v1=` values during a rotation;
the verifier accepts the webhook when any one matches your secret.

## Testing

Inject `fetch` to test calls without a network, and `now` to test timestamps:

```ts
const payix = createPayixClient({ baseUrl: 'https://pay.test', tokenSource: () => 'tok', fetch: fakeFetch });
await verifyPayixWebhook({ secret, headers, rawBody, now: () => 1_700_000_000_000 });
```

To produce a signed webhook in a spec, HMAC-SHA256 `"${timestamp}.${body}"`
with `crypto.subtle` and send `v1=<hex>`.
