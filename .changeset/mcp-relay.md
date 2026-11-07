---
'@alxia/react-router': minor
---

New subpath `@alxia/react-router/mcp`: `mcpRelay({ api, secret: { header, value }, timeout? })`, a `beforeAll` plugin that serves an API's MCP and OAuth endpoints (`/mcp`, `/oauth/{authorize,token,register,revoke}` and the two `/.well-known` metadata documents) on the app's own origin. The client's Authorization, Origin, method and body go through, its Cookie never does, no session Bearer is added, `X-Forwarded-For` is overwritten with the client address and the shared secret header is set. Bodies are limited to 256 KiB on `/mcp` and 64 KiB on `/oauth/*`. The response keeps its status, streamed body, `WWW-Authenticate` and `Retry-After`, drops `Set-Cookie` and gains a restrictive CSP and `nosniff`. The app installs `@alxia/proxy`, an optional peer of the package that only this subpath imports: `bun add @alxia/proxy`.
