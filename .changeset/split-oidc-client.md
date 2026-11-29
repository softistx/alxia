---
'@softistx/alxia-react-router': patch
---

Splits the `/oidc` client into a context resolved once and one module per concern (refresh, user, callback, logout). No change to its behaviour or its exports.
