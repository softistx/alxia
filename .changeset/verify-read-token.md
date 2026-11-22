---
"@softistx/alxia-react-router": patch
---

Republishes 0.84.0, whose CI publish never reached npm: the artifact check could not see the restricted peer. **Breaking (from 0.83):** the optional peer `@nxgt/graphql-client` is replaced by `@softistx/graphql-client ^0.9.0`; see the 0.84.0 entry for the migration. No code change since 0.84.0.
