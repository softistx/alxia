---
'@alxia/react-router': minor
---

A link route can answer a `fetch` caller with its redirects as data. `@alxia/react-router/session` exports `handOver(response)` and `handingOver(action)`: a 3xx with a `Location`, returned or thrown (the 302 `linkArgs` throws for a refused token), becomes a 200 `{ redirect: location }` with the other headers (the cookies) kept. `@alxia/react-router/session/model` exports `postLinkRequest(path, email)` and `postLinkArgs(path, body, fields)`, which post the JSON and return the refusal shape of a promise-based auth form (`{ form, retryAfter, ...fields }`, or `undefined` when accepted or a redirect is followed), with `LinkPostRefusal` and `LinkPostOptions`. Additive.
