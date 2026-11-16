---
'@alxia/react-router': minor
---

`/oidc`: the relying party pushes its authorization request (RFC 9126) and binds tokens with DPoP (RFC 9449). `par: 'auto' | 'always' | 'never'` (`'auto'` by default pushes when discovery says `require_pushed_authorization_requests: true`, to the `pushed_authorization_request_endpoint` with the client authentication of `/token`, and redirects with `client_id` and `request_uri`); `dpop: { alg?: 'ES256' | 'EdDSA' }` (off by default) makes a key pair per sign-in, kept in the sealed cookies, sends a proof at `/token` for the code and the refresh, retries once on `use_dpop_nonce`, and gives `OidcUser.dpop` (`proof`, `headers`, `fetch`) to sign calls to a resource. `generateDpopKey` and `signDpopProof` are exported. New error code `par-failed`.

`OidcUser` gains a `dpop` field (`null` unless the tokens are DPoP-bound): a hand-built `OidcUser` in a test double needs `dpop: null`.
