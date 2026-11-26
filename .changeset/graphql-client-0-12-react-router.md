---
'@softistx/alxia-react-router': patch
---

Accept `@softistx/graphql-client` 0.12: the optional peer range is now `^0.9.0 || ^0.10.0 || ^0.11.0 || ^0.12.0`. The package uses neither `queryIncremental` nor `hasNext`, which 0.12 removes or replaces; `/subscription/react` only uses `useSubscription`. The specs run against 0.12.
