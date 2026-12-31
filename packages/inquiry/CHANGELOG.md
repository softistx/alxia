# @softistx/alxia-inquiry

## 0.3.2

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.

## 0.3.1

### Patch Changes

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@softistx/redis` 0.25 is accepted as a peer.

## 0.3.0

### Minor Changes

- [#1230](https://github.com/softistx/alxia/pull/1230) [`e1aa1e8`](https://github.com/softistx/alxia/commit/e1aa1e838830d7d0c44763666f3b18262b7e0a41) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add an optional `sizes` (`{ label, options }`) to the inquiry context, for an app that does not measure an organisation by its team. The keys of `options` are the values `size` accepts, and the operator mail shows `label` and the key's wording. Without it the five default codes and the `Taille` row are unchanged. Empty `options` throw a `TypeError` on a demo submission.

## 0.2.0

### Minor Changes

- [#1142](https://github.com/softistx/alxia/pull/1142) [`7287c78`](https://github.com/softistx/alxia/commit/7287c78299b5e385ebc4a6f91dbfcd099db0cfc1) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add an optional `redisPrefix` to the inquiry context. It prefixes the rate-limit and acknowledgment keys (`<prefix>:inquiry:<address>`, `<prefix>:inquiry:ack:<id>`) so they fit a Redis ACL user restricted to a key pattern. Without it the keys are unchanged.

## 0.1.0

### Minor Changes

- [#1138](https://github.com/softistx/alxia/pull/1138) [`434348e`](https://github.com/softistx/alxia/commit/434348e0f4791c1f714fb0559c4662d726f277a3) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@softistx/alxia-inquiry`: the server side of a public "request a demo" and "contact us" form. `handleInquiry` validates the kind's zod schema, drops a filled honeypot silently, verifies the `@softistx/captcha` proof, limits each address through `@softistx/redis`, mails the operator with `Reply-To` set to the requester and sends a short acknowledgment in the page language at most once per address per hour. Nothing is stored. The answer is `{ ok: true }` or a typed refusal (`invalid`, `captcha`, `rate-limited`, `send-failed`); `inquiryChallenge` creates the page's captcha challenge.
