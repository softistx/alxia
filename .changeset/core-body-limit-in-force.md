---
"@alxia/core": minor
---

`app.bodyLimitInForce` reads the `bodyLimit()` a route declared next would get (`undefined` when none; a group's app reports the one it inherits), without declaring a route. `@alxia/graphql` uses it to validate an inherited limit before it declares its endpoint.
