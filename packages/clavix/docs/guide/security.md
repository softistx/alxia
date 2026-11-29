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

A token bound to a key carries `cnf.jkt` (RFC 9449): a thief of the token cannot use it without the
private key. Turn the check on with `dpop`:

```ts
import { clavix, hmacDpopNonce } from '@softistx/alxia-clavix';
import { redisDpopReplayStore } from '@softistx/alxia-redis';

const auth = clavix({
	domain: 'clavix.example.com',
	audience: 'https://api.example.com',
	dpop: {
		origin: 'https://api.example.com', // the URL clients call, not the proxy's
		replay: redisDpopReplayStore(redis.client, { name: 'dpop' }),
		nonce: hmacDpopNonce({ secret: process.env.DPOP_NONCE_SECRET }), // optional
	},
});
```

A client sends `Authorization: DPoP <token>` and a `DPoP: <proof>` header. On every call
`auth.bearer()` checks, in this order:

1. the token verifies as before, and carries `cnf.jkt` (else `dpop_unbound`);
2. the proof is one JWT, header `typ` `dpop+jwt`, `alg` `ES256` or `EdDSA` (`dpop.algorithms`), and a
   public `jwk` (`EC` P-256 or `OKP` Ed25519, no private member), with a valid signature by that key;
3. `htm` is the request method, `htu` is `dpop.origin` plus the request path (query and fragment
   ignored);
4. `iat` is at most `maxAgeSec` (60) old and at most `clockSkewSec` (5) ahead;
5. `jti` is present, `ath` is the base64url SHA-256 of the access token, and the JWK thumbprint
   (RFC 7638) of the proof key equals `cnf.jkt`;
6. with `nonce`, the proof carries a nonce the server issued;
7. only then the `jti` is recorded in `dpop.replay`: a refused proof is never recorded, and one
   already recorded is `dpop_proof_replay`.

A token with `cnf.jkt` sent as `Bearer` is always refused (`dpop_required`), also when `dpop` is not
configured: without the proof it is a stolen token. A token without `cnf.jkt` keeps working as `Bearer`.

Traps:

- **`origin` is yours, never a header.** Behind a proxy the request URL is the internal one, and
  `Host` or `X-Forwarded-*` are what an attacker sends. The proof's `htu` is compared with the public
  origin you configure and the path the API receives: a proxy that rewrites the path (a prefix it
  strips) breaks `htu`.
- **The replay store must be shared.** `memoryDpopReplayStore()` is for tests and one instance: with
  two instances, a proof replayed on the other one is accepted. Use `redisDpopReplayStore` from
  `@softistx/alxia-redis`, or a store of your own (`claim(key, ttlMs)` answering `true` once,
  atomically). A store that throws makes the request fail: a proof is never accepted unchecked.
- **Nonces.** With `nonce`, a proof without a valid one is a 401 `use_dpop_nonce` carrying a fresh
  `DPoP-Nonce` header: the client retries once with it in the proof. `hmacDpopNonce` is stateless
  (every instance with the same secret accepts the nonces of the others) and expires after `ttlMs`
  (5 minutes). A nonce limits how long a proof can be pre-made; the `jti` check still stops replays.
- The access token's own `jti` is not the proof's: the replay store holds proofs, under
  `<jkt>:<jti>`, for `maxAgeSec + clockSkewSec`.

## Step-up

`acr` and `auth_time` are readable on `user.claims`, but this package does not enforce an
authentication strength: that is the identity provider's decision (see the [roadmap](../roadmap.md)).
