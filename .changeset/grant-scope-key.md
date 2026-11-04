---
'@alxia/react-router': minor
---

`oauthGrants` infers the type of the scope keys from the `scopes` table: `GrantScopeInfo<K>`, `GrantScope<K>`, `GrantsOptions`, `GrantsRoute` and `ListedGrant` take a type parameter `K extends string` (default `string`), so a listed scope's `key` is `K | undefined` (`'read' | 'write' | undefined` for a table written with literal keys) and an app no longer casts it to index its own wording. Callers without a literal table keep `string`. Fixes [#557](https://github.com/softistx/alxia/issues/557).
