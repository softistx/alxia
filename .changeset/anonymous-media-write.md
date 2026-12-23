---
'@softistx/alxia-react-router': minor
---

`/media`: `MediaProxyOptions` has `anonymous`. With `anonymous: true`,
`proxyMediaWrite` relays a `PUT` or `DELETE` whose `getToken` gives no token,
with no Bearer, for a write the API authorizes by something else, such as a
grant in a header copied by `headers`. The same-site check, `requireHeaders`,
`kinds`, `maxBytes` and `timeout` apply as before. Off by default: such a write
is still a 401.
