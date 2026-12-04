---
'@softistx/alxia-react-router': patch
---

Fix `refreshedCookies` and `withRefreshedCookies` dropping the rotated session cookie when the first session read of a request refreshed the tokens. The browser kept the old refresh token, the identity provider saw it replayed and revoked the grant, which signed users out every 15 to 40 minutes.
