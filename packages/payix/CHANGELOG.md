# @softistx/alxia-payix

## 0.1.1

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.

## 0.1.0

### Minor Changes

- [#1130](https://github.com/softistx/alxia/pull/1130) [`a5b4dbb`](https://github.com/softistx/alxia/commit/a5b4dbb9d4ee63dd832e4937cededcb32b3a2aaa) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@softistx/alxia-payix`: a typed client of the Payix payments API (`createPayixClient`: `createPaymentIntent`, `getPaymentIntent`, `refundPayment`, with required idempotency keys and a `PayixError` carrying `status` and `code`) and `verifyPayixWebhook`, which checks the `Payix-Signature` HMAC and timestamp with WebCrypto and returns the typed event.
