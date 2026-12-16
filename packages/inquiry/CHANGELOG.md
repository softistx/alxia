# @softistx/alxia-inquiry

## 0.1.0

### Minor Changes

- [#1138](https://github.com/softistx/alxia/pull/1138) [`434348e`](https://github.com/softistx/alxia/commit/434348e0f4791c1f714fb0559c4662d726f277a3) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@softistx/alxia-inquiry`: the server side of a public "request a demo" and "contact us" form. `handleInquiry` validates the kind's zod schema, drops a filled honeypot silently, verifies the `@softistx/captcha` proof, limits each address through `@softistx/redis`, mails the operator with `Reply-To` set to the requester and sends a short acknowledgment in the page language at most once per address per hour. Nothing is stored. The answer is `{ ok: true }` or a typed refusal (`invalid`, `captcha`, `rate-limited`, `send-failed`); `inquiryChallenge` creates the page's captcha challenge.
