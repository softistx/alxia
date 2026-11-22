---
'@softistx/alxia-react-router': minor
---

The optional peer `@nxgt/graphql-client` moved to `@softistx/graphql-client ^0.9.0`. The `/subscription/react` hook imports `useSubscription` and `GraphQLDocument` from the new name, and the docs name it. Consumers switch their dependency and their imports from `@nxgt/graphql-client` to `@softistx/graphql-client`.
