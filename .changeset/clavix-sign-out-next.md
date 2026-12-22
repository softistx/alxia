---
"@softistx/alxia-react-router": patch
---

`clavixRoutes()`: the sign-out keeps the `next` a page posts
(`useSignOut({ next })`). It is carried over the provider's end-session hop in
the signed-out cookie, and `landing` puts it on the sign-in page, so signing in
again returns to that page. Only a path of this site is kept.
