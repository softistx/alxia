---
'@alxia/react-router': minor
---

Add a `sameSite` option (`'lax'` by default, `'strict'`, `'none'`) to `sessionCookies` and `serializeCookie`, and `signedSession` to `@alxia/react-router/session`: a signed, stateless session cookie (HMAC-SHA256 over the expiry and a nonce) for one local operator with no Janus ([#518](https://github.com/softistx/alxia/issues/518)).
