---
'@alxia/react-router': minor
---

`socialRoutes()` keeps the visitor's checked `?next` through the provider round trip and gives it to `complete(input, { request, context, returnTo })`. A `session` or `secondFactor` outcome with no `returnTo` of its own now lands on it instead of `/`, so an API that does not echo the path needs no cookie of the app's own. The path rides in the existing flow cookie (no second cookie; the value is the bare token while `returnTo` is `/`), and flow cookies written by earlier versions are still read. `returnTo` is checked again by `safeNext` on the way out. Drop a wrapper cookie that did this; callers that ignore `returnTo` keep working.
