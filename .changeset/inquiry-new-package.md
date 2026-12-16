---
'@softistx/alxia-inquiry': minor
---

Add `@softistx/alxia-inquiry`: the server side of a public "request a demo" and "contact us" form. `handleInquiry` validates the kind's zod schema, drops a filled honeypot silently, verifies the `@softistx/captcha` proof, limits each address through `@softistx/redis`, mails the operator with `Reply-To` set to the requester and sends a short acknowledgment in the page language at most once per address per hour. Nothing is stored. The answer is `{ ok: true }` or a typed refusal (`invalid`, `captcha`, `rate-limited`, `send-failed`); `inquiryChallenge` creates the page's captcha challenge.
