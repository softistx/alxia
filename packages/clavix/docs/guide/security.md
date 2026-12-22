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
import { connectRedis } from '@softistx/redis';
import { clavix, hmacDpopNonce } from '@softistx/alxia-clavix';
import { redisDpopReplayStore } from '@softistx/alxia-redis';

const connection = await connectRedis(Bun.env['REDIS_URL']!);

const auth = clavix({
	domain: 'clavix.example.com',
	audience: 'https://api.example.com',
	dpop: {
		origin: 'https://api.example.com', // the URL clients call, not the proxy's
		replay: redisDpopReplayStore(connection.client, { name: 'dpop' }),
		nonce: hmacDpopNonce({ secret: Bun.env['DPOP_NONCE_SECRET']! }), // optional, 16 characters or more
	},
});
```

`@softistx/alxia-redis` needs no peer on `@softistx/alxia-clavix`: its store is typed by shape, and the
two are kept in step by a type-level spec in clavix.

A client sends `Authorization: DPoP <token>` and a `DPoP: <proof>` header. The guard is
`@softistx/alxia-jwt`'s `bearer()` with the DPoP half plugged in through its extension point, so
the 401 bodies, the cookie mode and `alxia({ errors: 'problem' })` are the same. On every call
`auth.bearer()` checks, in this order:

1. the token verifies as before, and carries `cnf.jkt` (else `dpop_unbound`; `dpop_unsupported` when
   `dpop` is not configured at all);
2. the proof is one JWT, header `typ` exactly `dpop+jwt` (compared case-sensitively), no `crit`
   header (an extension this server cannot understand, refused as `dpop_proof_malformed`), `alg`
   `ES256` or `EdDSA` (`dpop.algorithms`), and a public `jwk` (`EC` P-256 or `OKP` Ed25519, no
   private member), with a valid signature by that key;
3. `htm` is the request method, `htu` is `dpop.origin` plus the request path (query and fragment
   ignored; scheme and host compared without case, `:443` and `:80` equal to none, the path exact,
   userinfo refused);
4. `iat` is at most `maxAgeSec` (60) old and at most `clockSkewSec` (5) ahead;
5. `jti` is present (at most 256 characters), `ath` is the base64url SHA-256 of the access token,
   and the JWK thumbprint (RFC 7638) of the proof key equals `cnf.jkt`;
6. with `nonce`, the proof carries a nonce the server issued;
7. only then the `jti` is recorded in `dpop.replay`: a refused proof is never recorded, and one
   already recorded is `dpop_proof_replay`.

A token with `cnf.jkt` sent as `Bearer`, or in the cookie, is always refused (`dpop_required`), also
when `dpop` is not configured: without the proof it is a stolen token. A token without `cnf.jkt` keeps
working as `Bearer`.

### Requiring DPoP

By default a token without `cnf.jkt` keeps working as `Bearer`. An API whose clients all use DPoP says so,
and a token that lost its binding (a client registered without DPoP, say) is then refused:

```ts
const resource = clavixResource({ issuer, audience, origin, replay, viewerOf, requireDpop: true });
```

| Request | Answer |
| --- | --- |
| a token without `cnf.jkt`, under `Bearer` or `DPoP` | 401 `dpop_binding_required`, `WWW-Authenticate: DPoP error="invalid_token", …`; `viewerOf` is not called |
| a bound token under `Bearer` | 401 `dpop_required`, as without the option |
| any other refused `Bearer` token (expired, bad signature) | its own `reason`, challenged with `DPoP` |
| an `Authorization` header with no token in it | 401 `missing`, `WWW-Authenticate: DPoP algs="…"` |
| no `Authorization` header | goes on, `viewer: null`, as without the option |

`streamViewer` answers `null` for an unbound token too. The option belongs to `clavixResource()`:
`clavix().bearer()` has no equivalent, and `verify()` checks a token, never a proof or a binding.

### Long-lived streams

`clavixResource().streamViewer(request)` serves a subscription or a WebSocket upgrade. It re-checks the
token alone (signature, `iss`, `aud`, `exp`, the `scope` option, `viewerOf`) and never reads the proof
or the replay store again: the `viewer` guard already checked the proof, and spent its `jti`, when the
stream's request started. It therefore trusts the guard for the proof, and only for the very `Request`
object the guard accepted. A key-bound token (`cnf.jkt`) on any other request returns `null`, as does a
request carried by no guard: a route excluded by `carries`, a route or socket declared before
`.use(resource.viewer)`, a handler outside the chain. Without that rule such a request would accept a
stolen token with no proof at all. An unbound token is unaffected. Hand `streamViewer` that very object, never a copy. In alxia-graphql's `context` factory
(`GraphQLContextInit`) it is `serverContext.request`: over HTTP and SSE the factory's own `request` is the
same object, but over WebSocket graxia runs each operation on a copy (`new Request(host.request, { signal })`),
so the factory's `request` is never proven and `serverContext.request` (the upgrade request the guard
saw) is. The proof is also tied to the token the guard accepted: the request must still carry that
token.

### Migrating a deployment

This is a behaviour change. Until now a token with `cnf.jkt` passed as a bearer token; now it is a 401
`dpop_required`. Before upgrading an API that receives bound tokens:

1. add `dpop` to `clavix()` (a replay store, and the public `origin`);
2. have the clients send `Authorization: DPoP <token>` and a proof header, instead of
   `Authorization: Bearer <token>`;
3. tokens without `cnf.jkt` need nothing: they keep working as `Bearer`.

The `WWW-Authenticate` of a request with no token also changes with `dpop`: `Bearer` becomes
`Bearer, DPoP algs="ES256 EdDSA"` (the algorithms you accept).

### Multi-instance

The replay store must be shared. `memoryDpopReplayStore()` is for tests and one instance: with two
instances, a proof replayed on the other one is accepted. It also keeps at most `maxEntries` live
proofs (10 000 by default) and throws past that, rather than growing without bound or forgetting one.
Use `redisDpopReplayStore` from `@softistx/alxia-redis`, or a store of your own (`claim(key, ttlMs)`
answering `true` once, atomically). A store that throws makes the request fail with a 500: a proof is
never accepted unchecked. The store holds proofs under `<jkt>:<jti>`, for `maxAgeSec + clockSkewSec`
plus a 5 second margin. The access token's own `jti` is not the proof's.

### Behind a proxy (`htu`)

`origin` is yours, never a header. Behind a proxy the request URL is the internal one, and `Host` or
`X-Forwarded-*` are what an attacker sends. The proof's `htu` is compared with the public origin you
configure and the path the API receives, so a proxy that strips a path prefix breaks `htu`
(`dpop_proof_url`). Giving a public base with a prefix is not built yet:
[softistx/alxia#993](https://github.com/softistx/alxia/issues/993).

### Nonces

With `nonce`, a proof without a valid one is a 401 `use_dpop_nonce` carrying a fresh `DPoP-Nonce`
header: the client retries once with it in the proof. A response to an accepted proof also carries a
fresh `DPoP-Nonce` once the nonce used is past half its life (RFC 9449 section 8.2), so the next proof
does not meet a refusal. `hmacDpopNonce` is stateless (every instance with the same secret accepts the
nonces of the others), derives its HMAC key from the secret with a label of its own, and expires nonces
after `ttlMs` (5 minutes by default; a finite number above 0, else a `TypeError`). A nonce limits how long a proof can be pre-made; the `jti` check still stops
replays.

## Step-up

`acr` and `auth_time` are readable on `user.claims`, but this package does not enforce an
authentication strength: that is the identity provider's decision (see the [roadmap](../roadmap.md)).
