# Security notes

## What is checked

A token is accepted only when its issuer is allowed, its signature verifies with that issuer's
published keys, and the RFC 9068 profile holds: header `typ` `at+jwt`, `aud` containing `audience`,
`exp`, `iat`, `sub`, `client_id` and `jti` present. The `iss` is read unverified, but only to pick
whose keys to verify with; an attacker cannot make a token valid by choosing it.

## Wildcard DNS

With `domain`, any `https://<label>.<domain>` is allowed. If the domain has wildcard DNS, an attacker
can mint valid-shaped issuers (`https://r4nd0m.clavix.example.com`) in unlimited number. Each unknown
one costs a discovery fetch, and many of them churn the LRU of `maxIssuers` key sets, evicting real
tenants' keys. Each fetch is bounded by `timeoutMs` and the memory by `maxIssuers`; the number of fetches is not,
hence the mitigations below. There is no bypass: a token from such an issuer verifies only if that host really
serves keys for it, which the attacker cannot do under your domain.

Mitigations:

- list tenants in `issuers` instead of `domain` when they are few and known;
- keep `maxIssuers` above the real tenant count, so churn costs fetches, not correctness;
- restrict the API's outbound network (egress) to the Clavix hosts;
- rate-limit unauthenticated requests upstream.

## DPoP

A token bound to a key carries `cnf.jkt` (RFC 9449). It is exposed on `user.claims.cnf`, but the
proof is NOT checked here: a stolen DPoP-bound token verifies like a bearer token. Check the proof
yourself if you rely on binding.

## Step-up

`acr` and `auth_time` are readable on `user.claims`, but this package does not enforce an
authentication strength: that is the identity provider's decision (see the [roadmap](../roadmap.md)).
