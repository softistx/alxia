---
'@softistx/alxia-clavix': minor
---

`clavixPictureHandler`'s `authorize` now receives the route's context as a third argument, `authorize(request, accountId, context)`, typed through a `Ctx` generic (`clavixPictureHandler<Ctx>`, `ClavixPictureOptions<Ctx>`, `ClavixPictureHandler<Ctx>`). `clavixPictureRoute` passes its context and requires `Ctx` of the app that mounts it, so an `authorize` can read the viewer an earlier middleware resolved. A callback that reads only the request keeps working, and a handler called by hand takes the context as an optional third argument while `Ctx` is `unknown`.
