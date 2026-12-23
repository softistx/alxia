---
'@softistx/alxia-react-router': minor
---

Faster navigation: `RouterLink` prefetches on intent by default
(`prefetch="none"` opts out), and `createServer()` lets the browser reuse that
data for the click instead of running the loaders twice. The answer to a
prefetch is sent `private, max-age=5` with `Vary: Cookie, Referer`, and any
write the browser sends ends it; `prefetchCache: false` turns it off. A page
whose `Referrer-Policy` is `no-referrer` reuses nothing. New `prefetchCache()`
and `isPrefetch()`.

To check when you upgrade:

- give `prefetch="none"` to a link whose `GET` does something, and check
  `isPrefetch(request)` in its loader;
- a route whose `headers` sets its own `Cache-Control` is still prefetched, but
  its click asks the server again: drop a `no-store` your server already adds,
  or give its links `prefetch="none"`;
- `oidcClient` no longer refreshes a session on a prefetch, and the sign-in
  routes of `oidcRoutes` and `clavixRoutes` answer a prefetch `503`;
- a `POST`, `PUT`, `PATCH` or `DELETE` from a browser is answered with a
  `__alxia_data` cookie.
