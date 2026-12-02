---
'@softistx/alxia-react-router': patch
---

`signIn.signInStep` now carries `throttled: true` and `retryAfter` in its answer for every timed wait (a `429`, or a refusal with `reason: "throttled"`), as the mail-link steps already did. The API's per-IP `429 auth.errors.too-many-attempts` has no `reason`, so a password sign-in form got no `retryAfter` and showed a fixed sentence instead of its countdown. Fixes [#1018](https://github.com/softistx/alxia/issues/1018).
