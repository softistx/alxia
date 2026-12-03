---
"@softistx/alxia-clavix": minor
---

New exported type `ClavixSubject` (`issuer`, `subject`, `scopes`): the principal fields every path provides. A `viewerOf` typed on it is accepted by `clavixResource` without a cast, and can be shared with code that has only a token's claims. `ViewerOf` is unchanged, so an inline `viewerOf` still reads the full `ClavixPrincipal`.
