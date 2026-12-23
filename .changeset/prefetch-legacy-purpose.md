---
'@softistx/alxia-react-router': patch
---

`isPrefetch` reads the legacy `Purpose: prefetch` header only on a `.data` request; `Sec-Purpose: prefetch` counts on every request, as before. Safari sends `Purpose: prefetch` on a document it preloads and then shows: with an ended access token, `requireOidcUser` answered it `503` with no body instead of refreshing, and the sign-in route refused it instead of starting the sign-in ([#1191](https://github.com/softistx/alxia/issues/1191)).
