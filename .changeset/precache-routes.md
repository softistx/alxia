---
"@softistx/alxia-react-router": minor
---

`alxia({ worker: { precacheRoutes } })` and `buildWorker({ precacheRoutes })` choose which routes' code the service worker precaches: `"all"` (the default, unchanged), `"root"` (the client entry and the root route with their imports and CSS, plus the offline page and `precacheAssets`), or a `RegExp` or `(routeId) => boolean` over the route ids that adds the matching routes to those. The other routes are cached when visited, so an app with many routes no longer downloads them all on its first visit. `precacheList(manifest, routes)` takes the same option, `PrecacheRoutes` is exported from `/pwa`, and `injectedPrecache()` is exported from `/pwa/worker`. Fixes #938.
