---
'@softistx/alxia-react-router': patch
---

`clavix.middleware` (`/clavix`) fits React Router's `Route.MiddlewareFunction[]` without a cast: it is now typed as answering what `next` answers, instead of `Promise<unknown>`. The behaviour is unchanged. A stub typed as `ClavixRoutes['middleware']` keeps compiling when it answers `next()`; one that answers a value of its own without it no longer does.
