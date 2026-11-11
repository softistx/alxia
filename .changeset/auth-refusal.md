---
'@alxia/react-router': minor
---

Add `authRefusal(answer, fields)` to `@alxia/react-router/fetcher`: it maps an auth route action's answer (`sent`, `formError`, `retryAfter`, `fieldErrors`) to the refusal an auth form's `onSubmit` returns (`form`, `retryAfter`, one entry per listed field), or `undefined` when the answer was sent. Also exports `AuthAnswer` and `AuthRefusal`.
