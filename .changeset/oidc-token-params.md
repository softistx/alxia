---
'@alxia/react-router': minor
---

`oidcClient` takes `tokenParams`, extra parameters of the token request (for example `{ resource: 'https://api.example' }`, RFC 8707), sent beside `authorizationParams` on the code exchange and on every refresh. The parameters the flow owns (`grant_type`, `code`, `redirect_uri`, `code_verifier`, `refresh_token`, `scope`) win over them.
