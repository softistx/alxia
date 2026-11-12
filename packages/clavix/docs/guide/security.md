# Security notes

## What is checked

A token is accepted only when its issuer is allowed, its signature verifies with that issuer's
published keys, and the RFC 9068 profile holds: header `typ` `at+jwt`, `aud` containing `audience`,
`exp`, `iat`, `sub`, `client_id` and `jti` present. The `iss` is read unverified, but only to pick
whose keys to verify with; an attacker cannot make a token valid by choosing it.

## Wildcard DNS

With `domain`, any `https://<label>.<domain>` is allowed. If the domain has wildcard DNS, an attacker
can mint valid-shaped issuers (`https://r4nd0m.clavix.example.com`) in unlimited number. Each unknown
one costs a discovery fetch. Those issuers cannot evict real tenants: a new issuer waits in a small
probation cache (`probation`, `min(maxIssuers, 16)` by default) and moves to the `maxIssuers` cache only
after a token from it verifies, and `warm` issuers are pinned outside both. Forged issuers only push
each other out of probation. Each fetch is bounded by `timeoutMs` and the memory by the two caches; the
number of fetches is not, hence the mitigations below. A genuine new tenant whose first token arrives
during a flood may have to be fetched again. There is no bypass: a token from such an issuer verifies only if that host really
serves keys for it, which the attacker cannot do under your domain.

Dedicate `domain` to Clavix tenants: no other host may live under it. A third-party `status.` or
`docs.` host, or a dangling CNAME someone can claim, would be a trusted issuer. Host those names
elsewhere, or list the issuers you trust in `issuers` and leave `domain` out.

Mitigations:

- list tenants in `issuers` instead of `domain` when they are few and known;
- keep `maxIssuers` above the real tenant count, and put the tenants you cannot afford to refetch in `warm`;
- restrict the API's outbound network (egress) to the Clavix hosts;
- rate-limit unauthenticated requests upstream.

## DPoP

A token bound to a key carries `cnf.jkt` (RFC 9449). It is exposed on `user.claims.cnf`, but the
proof is NOT checked here: a stolen DPoP-bound token verifies like a bearer token. Check the proof
yourself if you rely on binding.

## Step-up

`acr` and `auth_time` are readable on `user.claims`, but this package does not enforce an
authentication strength: that is the identity provider's decision (see the [roadmap](../roadmap.md)).
