# @softistx/alxia-payix

A typed client of the Payix payments API and a verifier of its signed
webhooks, for an app that takes payments through Payix. Built on `fetch` and
WebCrypto only: no runtime dependency, no `node:crypto`, it runs on Bun and in any
WebCrypto runtime.

```sh
bun add @softistx/alxia-payix
```

## Create a payment

Your app calls Payix with a machine token (client credentials, for example
`tokenSource` from `@softistx/alxia-clavix/machine`). `tokenSource` is a
function returning the bearer; it is called for each request, so a cached
token source renews itself.

```ts
import { createPayixClient } from '@softistx/alxia-payix';
import { tokenSource } from '@softistx/alxia-clavix/machine';

const tokens = tokenSource({
	origin: 'https://id.example.com',
	audience: 'https://pay.example.com',
	clientId: process.env.PAYIX_CLIENT_ID!,
	clientSecretFile: '/run/secrets/payix_client_secret',
	scope: 'payix',
});

const payix = createPayixClient({
	baseUrl: 'https://pay.example.com',
	tokenSource: async () => (await tokens.get()).value,
});

const intent = await payix.createPaymentIntent(
	{ amount: 5000, reference: 'order-1042', description: 'Order 1042', returnUrl: 'https://app.example.com/orders/1042' },
	{ idempotencyKey: 'order-1042-payment' },
);
// Send the payer to intent.checkoutUrl
```

`amount` is a whole number of francs (XAF, no decimals). The idempotency key is
required: retry a call with the same key and the same request and you get the
first answer back; the same key with another request is refused with
`idempotency-conflict`.

## Read a payment

```ts
const { intent, attempts, refunds, proof } = await payix.getPaymentIntent(intentId);
if (intent.status === 'succeeded') console.log(proof?.operatorTransactionId);
```

## Refund a payment

```ts
const { refund, note } = await payix.refundPayment(
	intentId,
	{ amount: 1000, reason: 'item out of stock' }, // leave `amount` out for the whole refundable amount
	{ idempotencyKey: 'order-1042-refund-1' },
);
// note === 'manual-refund-required': the operator cannot refund, pay the money back by hand.
```

## Handle errors

```ts
import { PayixError } from '@softistx/alxia-payix';

try {
	await payix.getPaymentIntent(intentId);
} catch (error) {
	if (error instanceof PayixError && error.code === 'not-found') {
		// error.status is the HTTP status (0 when Payix could not be reached)
	}
	throw error;
}
```

## Verify a webhook

Payix posts signed JSON events to your app client's webhook URL. Verify the
**raw** body, before parsing it, and answer with a 2xx. Delivery is at least
once: deduplicate on `event.id`.

```ts
import { PayixWebhookError, verifyPayixWebhook } from '@softistx/alxia-payix';

export async function POST(request: Request): Promise<Response> {
	try {
		const event = await verifyPayixWebhook({
			secret: process.env.PAYIX_WEBHOOK_SECRET!, // the whole whsec_… string
			headers: request.headers,
			rawBody: await request.text(),
		});
		if (event.type === 'payment_intent.succeeded') {
			// mark the order paid, once per event.id
		}
		return new Response(null, { status: 204 });
	} catch (error) {
		if (error instanceof PayixWebhookError) return new Response(null, { status: 400 });
		throw error;
	}
}
```

A `Payix-Signature` header may carry several `v1=` values (a rotated secret);
one valid value is enough. A timestamp more than 300 seconds from the clock is
refused (`toleranceSeconds`).

## API

| Export | What it is |
| --- | --- |
| `createPayixClient({ baseUrl, tokenSource, fetch? })` | the client: `createPaymentIntent(input, { idempotencyKey })`, `getPaymentIntent(id)`, `refundPayment(id, { amount?, reason }, { idempotencyKey })` |
| `PayixError` | a refusal or failure: `status`, `code` (the API's `error.code`, `unexpected-response`, or `network`) |
| `verifyPayixWebhook({ secret, headers, rawBody, toleranceSeconds?, now? })` | checks the signature and the timestamp, returns the `PayixEvent` |
| `PayixWebhookError` | `reason`: `invalid-signature`, `stale-timestamp` or `malformed` |
| `CreatePaymentIntentInput`, `PayixPaymentIntent`, `PayixPaymentIntentDetail`, `RefundPaymentInput`, `PayixRefundResult`, `PayixRefund`, `PayixEvent`, `PayixEventType`, … | the types |

## Documentation

- [Guide](https://github.com/softistx/alxia/blob/develop/packages/payix/docs/guide.md): the flow, idempotency, errors, webhooks, and testing.
- [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/payix/docs/troubleshooting.md): an error, and what to do about it.
- [Roadmap](https://github.com/softistx/alxia/blob/develop/packages/payix/docs/roadmap.md): what is coming, and what is not planned.
