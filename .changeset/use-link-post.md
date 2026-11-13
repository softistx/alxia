---
'@alxia/react-router': minor
---

`@alxia/react-router/session/react` exports `useLinkPost()` and the pure `refusalOf(answer)`. `send(body)` posts JSON to the page's action and resolves the form refusal `{ form, retryAfter, email }` (from `formError`, `retryAfter` and `fieldErrors.email`), or `undefined` when nothing was refused or a navigation aborted the post. `LinkAnswer` and `LinkRefusal` are exported.
