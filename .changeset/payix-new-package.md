---
'@softistx/alxia-payix': minor
---

Add `@softistx/alxia-payix`: a typed client of the Payix payments API (`createPayixClient`: `createPaymentIntent`, `getPaymentIntent`, `refundPayment`, with required idempotency keys and a `PayixError` carrying `status` and `code`) and `verifyPayixWebhook`, which checks the `Payix-Signature` HMAC and timestamp with WebCrypto and returns the typed event.
