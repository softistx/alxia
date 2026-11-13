---
'@alxia/core': minor
---

`requireProxySecret({ paths, secret })` keeps some paths for a relay: a request to one of them without the relay's shared secret header answers 403 `{ error: 'proxy_secret_required' }` (a problem under `errors: 'problem'`), and every other path goes on. The secret is validated when declared, like `trustProxy({ secret })`'s. `MCP_RELAY_PATHS` lists the MCP and OAuth paths a UI host relays to its API, and `OAUTH_LIMITED_PATHS` the four OAuth endpoints a reverse proxy rate-limits.
