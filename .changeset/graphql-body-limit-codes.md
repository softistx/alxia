---
"@alxia/graphql": minor
---

The body limit and the refusals are graxia's. `bodyLimit` (or the app's earlier `bodyLimit()`) is graxia's `limits.bodyBytes`: a body past it, declared or chunked, is `413` with `extensions.code: 'BODY_TOO_LARGE'` in graxia's JSON format (no longer core's `content_too_large` or an `application/problem+json`), and core's own counter no longer runs on the `POST`, so a chunked body is never an unreadable `400`. A form or `application/graphql` body is `415 UNSUPPORTED_MEDIA_TYPE`, whatever its size. Every refusal graxia builds has a stable `extensions.code`; `GraxiaErrorCode` is re-exported as a type. The `@graxia/core` peer is raised to `^0.7.0`, the first release with these codes. A bad `bodyLimit` throws graxia's `limits.bodyBytes must be a positive integer`.
