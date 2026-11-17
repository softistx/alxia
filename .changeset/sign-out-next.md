---
'@alxia/react-router': minor
---

`useSignOut` takes a return path: `useSignOut({ next })`, or per call `signOut({ next })` (the call's wins). It is posted as `{ next }` instead of `{}`, and `signIn.signOut` redirects to `${paths.signIn}?signed-out=1&next=<path>`, so the user lands there after signing in again. `next` goes through `safeNext` on both sides: a path that leaves the site is not posted, and one that arrives is dropped (today's redirect). Leaving it out changes nothing, and an explicit `to` still wins. `signOut` now accepts an optional `SignOutCall`, and `SignOutCall` and `signOutBody` are exported. Fixes [#809](https://github.com/softistx/alxia/issues/809).
