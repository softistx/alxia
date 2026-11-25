---
'@softistx/alxia-react-router': patch
---

Accept `@softistx/graphql-client` 0.11: the optional peer range is now `^0.9.0 || ^0.10.0 || ^0.11.0`. 0.11 only adds deprecations (`normalizedCache`, the cache and `fetchPolicy` options, `client.cache`, `./react`); `/subscription/react` still uses `@softistx/graphql-client/react` until its move to riva. The `/subscription/react` specs run against 0.11.
