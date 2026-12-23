---
'@softistx/alxia-react-router': minor
---

Faster navigation: `RouterLink` prefetches on intent by default
(`prefetch="none"` opts out), and `createServer()` lets the browser reuse that
data for the click (`private, max-age=5`, `Vary: Cookie, Referer` (so a page whose `Referrer-Policy` is `no-referrer` reuses nothing), ended by any write
the browser sends; `prefetchCache: false` turns it off). New `prefetchCache()`
and `isPrefetch()`.

To check when you upgrade:

- give `prefetch="none"` to a link whose `GET` does something, and check
  `isPrefetch(request)` in its loader;
- `oidcClient` no longer refreshes a session on a prefetch, and the sign-in
  routes of `oidcRoutes` and `clavixRoutes` answer a prefetch `503`;
- a `POST`, `PUT`, `PATCH` or `DELETE` from a browser is answered with a
  `__alxia_data` cookie.
