---
"@softistx/alxia": minor
"@softistx/alxia-graphql": patch
---

Add `ctx.timeout(seconds)`: it gives the request being served `seconds` of idle time (`0` for none) through Bun's `server.timeout`, bound to the request Bun handed over. Under a `bodyLimit` `ctx.request` is a copy that Bun ignores, so `server.timeout(ctx.request, …)` did nothing there, and a GraphQL operation could not extend its own idle time. A resolver now calls `context.timeout(150)` (graphql forwards it in the server context). It does nothing without a server (`app.request`).
