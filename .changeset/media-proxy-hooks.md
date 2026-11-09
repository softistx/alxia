---
"@alxia/react-router": minor
---

`@alxia/react-router/media`: opt-in hooks for an app that relays media through its BFF. `onRefusal(refusal, request)` words every answer of 400 and above (the proxy's own codes and the API's body and status), `onSuccess` shapes a write's 2xx JSON, `forwardQuery` (names, or `true`) passes the request's query string to the API on reads and writes, and `requireHeaders` refuses a write lacking a header with a 403 `header_required`. Defaults are unchanged. Fixes #624.
