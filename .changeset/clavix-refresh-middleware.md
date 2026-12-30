---
'@softistx/alxia-react-router': minor
---

`clavixRoutes` gives a root `middleware` that puts the cookies of a session refresh on every response, so a route no longer has to call `withRefreshedCookies`. A route that forgot it dropped the rotated refresh token, the spent one was presented again and the provider revoked the grant, which signed the user out after about one access-token lifetime. Mount it once, `export const middleware = [clavix.middleware];` in the root route. It covers thrown redirects and responses, resource routes and `.data` requests, adds nothing when a route already set the session cookie (by hand, or to end the session), and starts no refresh of its own. A response it adds the cookie to answers `Cache-Control: private, no-store` unless it was already `private` or `no-store`, so a shared cache never stores the cookie. A refresh that first happens after a streamed response has started cannot be added: read the session in an awaited loader such as the root's `viewer`.

The account picture relay now accepts a `?v=` of up to 13 digits (a date in milliseconds); it was limited to 10 and answered a silent 404. Anything else is still refused. Build the address with `accountPictureUrl`.
