---
'@softistx/alxia-react-router': minor
---

`createServer({ ip })`: `alxia({ ip })`'s option, such as `forwardedIp({ trusted: 2 })` from `@softistx/alxia`. `ctx.ip` is read from the forwarded headers while React Router's `request.url` stays the connection's own URL, so a client-written `X-Forwarded-Host` or `X-Forwarded-Proto` never reaches a loader. `proxy: trustProxy(...)` stays for apps that want the forwarded scheme and host. Give `ip` or `proxy`, not both: `createServer` throws.
