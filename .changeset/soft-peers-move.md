---
'@softistx/alxia-react-router': minor
---

**Breaking (0.x minor):** the optional peer `@nxgt/graphql-client >=0.7.0 <0.9.0` is replaced by `@softistx/graphql-client ^0.9.0`, so 0.7 and 0.8 are no longer accepted. Consumers of `/subscription/react` install the new package (`bun add @softistx/graphql-client`, and remove `@nxgt/graphql-client`) and change their imports from `@nxgt/graphql-client` and `@nxgt/graphql-client/react` to `@softistx/graphql-client` and `@softistx/graphql-client/react`. The API is unchanged.
