# Troubleshooting

Each entry is headed by the text you see: an exception thrown by `clavix` or `requireScope` at
startup (`verify` never throws), or the body of a 401 or 403.

**Startup**

- [`TypeError: clavix: give domain, issuers, or both`](#typeerror-clavix-give-domain-issuers-or-both)
- [`TypeError: clavix: audience is required`](#typeerror-clavix-audience-is-required)
- [`TypeError: clavix: maxIssuers must be a positive integer`](#typeerror-clavix-maxissuers-must-be-a-positive-integer)
- [`TypeError: clavix: domain must be an ASCII DNS name such as "clavix.example", got …`](#typeerror-clavix-domain-must-be-an-ascii-dns-name-such-as-clavixexample-got-)
- [`TypeError: clavix: issuer is not a URL: …`](#typeerror-clavix-issuer-is-not-a-url-)
- [`TypeError: clavix: issuer must be an https URL: …`](#typeerror-clavix-issuer-must-be-an-https-url-)
- [`TypeError: clavix: probation must be a positive integer`](#typeerror-clavix-probation-must-be-a-positive-integer)
- [`TypeError: clavix: the tenant of … is empty`](#typeerror-clavix-the-tenant-of--is-empty)
- [`TypeError: clavix: warm issuer … is not allowed`](#typeerror-clavix-warm-issuer--is-not-allowed)
- [`TypeError: clavix: dpop.origin must be an origin such as "https://api.example.com", got …`](#typeerror-clavix-dpoporigin-must-be-an-origin-such-as-httpsapiexamplecom-got-)
- [`TypeError: clavix: dpop.origin or dpop.base is required, and only one of them`](#typeerror-clavix-dpoporigin-or-dpopbase-is-required-and-only-one-of-them)
- [`TypeError: clavix: dpop.base must be an origin and an optional path prefix …`](#typeerror-clavix-dpopbase-must-be-an-origin-and-an-optional-path-prefix-such-as-httpsexamplecomapiv1-with-no-query-fragment-or-userinfo-got-)
- [`TypeError: clavix: dpop.replay is required`](#typeerror-clavix-dpopreplay-is-required)
- [`TypeError: clavix: dpop.algorithms takes ES256, EdDSA or both`](#typeerror-clavix-dpopalgorithms-takes-es256-eddsa-or-both)
- [`TypeError: clavix: dpop.maxAgeSec must be a finite number above 0`](#typeerror-clavix-dpopmaxagesec-must-be-a-finite-number-above-0)
- [`TypeError: clavix: dpop.clockSkewSec must be a finite number, 0 or more`](#typeerror-clavix-dpopclockskewsec-must-be-a-finite-number-0-or-more)
- [`TypeError: clavix: the dpop nonce secret needs 16 characters`](#typeerror-clavix-the-dpop-nonce-secret-needs-16-characters)
- [`TypeError: clavix: the dpop nonce ttlMs must be a finite number above 0`](#typeerror-clavix-the-dpop-nonce-ttlms-must-be-a-finite-number-above-0)
- [`TypeError: requireScope: give scopes, each a non-empty token without spaces or quotes`](#typeerror-requirescope-give-scopes-each-a-non-empty-token-without-spaces-or-quotes)

**Responses**

- [`401 { "error": "unauthorized", "reason": "issuer" }`](#401-reason-issuer)
- [`401 … "reason": "audience"`](#401-reason-audience)
- [`401 … "reason": "type"`](#401-reason-type)
- [`401 … "reason": "missing"`](#401-reason-missing)
- [`401 … "reason": "signature"` or `"algorithm"`](#401-reason-signature-or-algorithm)
- [`401 … "reason": "malformed"`](#401-reason-malformed)
- [`401 … "reason": "claims"`](#401-reason-claims)
- [`401 … "reason": "expired"` or `"not_yet_valid"`](#401-reason-expired-or-not_yet_valid)
- [`401 … "reason": "key"` or `"keys_unavailable"`](#401-reason-key-or-keys_unavailable)
- [`401 … "reason": "dpop_required"`, `"dpop_unsupported"`, `"dpop_malformed"` or `"dpop_unbound"`](#401-reason-dpop_required-dpop_unsupported-dpop_malformed-or-dpop_unbound)
- [`401 … "reason": "dpop_proof_*"`](#401-reason-dpop_proof_)
- [`401 … "reason": "dpop_nonce"`](#401-reason-dpop_nonce)
- [`500` on a request with a DPoP proof](#500-on-a-request-with-a-dpop-proof)
- [`403 { "error": "forbidden", "reason": "insufficient_scope" }`](#403-insufficient_scope)

**Traps**

- [`/ready` stays 503 or flips back](#ready-stays-503-or-flips-back)

## Startup

### `TypeError: clavix: give domain, issuers, or both`

Neither `domain` nor `issuers` was given, or `issuers` is empty (`[]` or `{}`) with no `domain`, so no
issuer could ever be allowed.

```ts
import { clavix } from '@softistx/alxia-clavix';

clavix({ domain: 'clavix.example.com', audience: 'https://api.example.com' });
```

### `TypeError: clavix: audience is required`

`audience` is missing or empty. Give the API's identifier, the one clients request tokens for (the
"Resource identifier" in Clavix). A token's `aud` must contain it exactly.

```ts
import { clavix } from '@softistx/alxia-clavix';

clavix({ domain: 'clavix.example.com', audience: 'https://api.example.com' });
```

### `TypeError: clavix: maxIssuers must be a positive integer`

`maxIssuers` was `0`, negative, fractional or `NaN`. Leave it out for 100, or give an integer of 1 or more.

### `TypeError: clavix: domain must be an ASCII DNS name such as "clavix.example", got …`

`domain` has fewer than two labels, a label that is empty, too long or has characters other than
letters, digits and hyphens, or an `xn--` label. Give the bare domain, with no scheme, port or path
(a leading or trailing dot is dropped).

```ts
import { clavix } from '@softistx/alxia-clavix';

clavix({ domain: 'clavix.example.com', audience: 'https://api.example.com' }); // not 'https://clavix.example.com'
```

### `TypeError: clavix: issuer is not a URL: …`

An entry of `issuers` does not parse as a URL. Give the full issuer, as the token carries it.

### `TypeError: clavix: issuer must be an https URL: …`

An entry of `issuers` is not `https`. Only `http` on `localhost`, `127.0.0.1` or `[::1]` is accepted,
for tests.

### `TypeError: clavix: probation must be a positive integer`

`probation` was `0`, negative, fractional or `NaN`. Leave it out for `min(maxIssuers, 16)`, or give an
integer of 1 or more.

### `TypeError: clavix: the tenant of … is empty`

In the `{ issuer: tenant }` form a tenant is `''`. Name it, or use the array form for an issuer with no tenant.

### `TypeError: clavix: warm issuer … is not allowed`

A `warm` entry fails the rules a token's issuer would: it is neither listed in `issuers` nor
`https://<one label>.<domain>`. Check for a trailing slash or a port.

```ts
import { clavix } from '@softistx/alxia-clavix';

clavix({
	domain: 'clavix.example.com',
	audience: 'https://api.example.com',
	warm: ['https://acme.clavix.example.com'], // no trailing slash
});
```

### `TypeError: clavix: dpop.origin must be an origin such as "https://api.example.com", got …`

`dpop.origin` is a scheme, host and optional port, no path, query, fragment or userinfo
(`https://api.example.com`).

### `TypeError: clavix: dpop.origin or dpop.base is required, and only one of them`

Give the public origin (`origin`) or the origin and a path prefix (`base`), not both and not neither.

### `TypeError: clavix: dpop.base must be an origin and an optional path prefix such as "https://example.com/api/v1", with no query, fragment or userinfo, got …`

`base` is `http(s)://host[:port][/prefix]`: remove the query, the fragment or the credentials.

### `TypeError: clavix: dpop.replay is required`

Give `dpop.replay`: `redisDpopReplayStore(connection.client, { name: 'dpop' })` from
`@softistx/alxia-redis`, or `memoryDpopReplayStore()` for tests and one instance.

### `TypeError: clavix: dpop.algorithms takes ES256, EdDSA or both`

`dpop.algorithms` is a non-empty list of `'ES256'` and `'EdDSA'`.

### `TypeError: clavix: dpop.maxAgeSec must be a finite number above 0`

`maxAgeSec` is in seconds, finite and above zero (60 by default).

### `TypeError: clavix: dpop.clockSkewSec must be a finite number, 0 or more`

`clockSkewSec` is in seconds, finite, zero or more (5 by default).

### `TypeError: clavix: the dpop nonce secret needs 16 characters`

`hmacDpopNonce({ secret })` takes a secret of at least 16 characters, shared by every instance
(`Bun.env['DPOP_NONCE_SECRET']!`).

### `TypeError: clavix: the dpop nonce ttlMs must be a finite number above 0`

`hmacDpopNonce({ ttlMs })` takes a finite number of milliseconds above 0 (default 300000, 5 minutes).

### `TypeError: requireScope: give scopes, each a non-empty token without spaces or quotes`

`requireScope()` got no scope, or one with a space, a quote or a backslash. One argument per scope:
`requireScope('invoices:read', 'invoices:write')`, not `requireScope('invoices:read invoices:write')`.

## Responses

### 401 reason `issuer`

The token's `iss` is readable but not allowed. Compare the token's `iss` (decode its payload)
with your options, byte for byte: a trailing slash (`https://acme.clavix.example.com/`), a port, a
different host or a second label (`a.b.clavix.example.com`) all refuse. A custom domain needs an entry
in `issuers`. See [Issuers and tenants](guide/issuers-and-tenants.md). Nothing is fetched for a refused issuer.

### 401 reason `audience`

The token's `aud` does not contain `audience`. The client asked Clavix for a token for another
resource. `audience` must equal the Resource identifier the client requested, character for character
(scheme, host, no extra trailing slash). It is not the request's `Host` header: the API's own host name
plays no part.

### 401 reason `type`

The token's header `typ` is not `at+jwt`: it is an ID token or another kind of JWT, not an RFC 9068
access token. The client must send the access token, not the ID token.

### 401 reason `missing`

No `Authorization: Bearer <token>` header (and no cookie, when `bearer({ cookie })` is set), or an `Authorization: Bearer`/`DPoP` header with no parsable token (the cookie is then not read). The client must send the access token.

### 401 reason `signature` or `algorithm`

`signature`: the token was not signed by a key the issuer publishes (tampered, or signed by another issuer). `algorithm`: its `alg` is not one the verifier accepts (`none` and `HS*` are always refused; see `algorithms`). Ask the client to request a fresh token from Clavix.

### 401 reason `malformed`

The value is not a three-part JWT, its payload is not JSON with a string `iss`, an RFC 9068 claim
(`iss`, `aud`, `exp`, `iat`, `sub`, `client_id`, `jti`) is missing or empty, or `scope`, `roles`,
`permissions` or `cnf` has the wrong shape (the profile refuses these first, so they are never `claims`). Check the header sends
`Authorization: Bearer <token>` with nothing else around the token.

### 401 reason `claims`

The token is valid, but its issuer has no tenant: it is listed in `issuers` as an array. The body's
`issues` points at `iss`. Use `{ issuer: tenant }` for such an issuer. Missing or badly shaped claims
are `malformed`, not `claims`.

### 401 reason `expired` or `not_yet_valid`

The token's `exp` has passed, or its `nbf` is in the future. Refresh the token, or check the
clocks; `clockTolerance` (seconds) allows for small skew.

### 401 reason `key` or `keys_unavailable`

`key`: no published key matches the token's `kid` (after one refetch). `keys_unavailable`: the issuer's
keys could not be fetched and none is cached. Check that the issuer's discovery document is reachable
from the API (egress, DNS, `timeoutMs`). See
[`@softistx/alxia-jwt`'s JWKS guide](https://github.com/softistx/alxia/blob/develop/packages/jwt/docs/guide/jwks.md).

### 401 reason `dpop_required`, `dpop_unsupported`, `dpop_malformed` or `dpop_unbound`

`WWW-Authenticate: DPoP error="invalid_token"` (with `dpop`). `dpop_required`: the token carries
`cnf.jkt` and was sent as `Bearer` or in the cookie (no proof), also when `clavix()` has no `dpop`
option. Send `Authorization: DPoP <token>` with a `DPoP` proof header, and give `clavix()` its `dpop`
option. `dpop_unsupported`: the `DPoP` scheme was used while `clavix()` has no `dpop` option; add it.
`dpop_malformed`: the token's `cnf` is not an object, or its `jkt` is present but not a non-empty string; ask Clavix for a new token.
`dpop_unbound`: the `DPoP` scheme with a token that has no `cnf.jkt`: ask Clavix for a DPoP-bound
token (send the proof at the token endpoint) or use `Bearer`.

### 401 reason `dpop_proof_*`

`WWW-Authenticate: DPoP error="invalid_dpop_proof"`. The suffix names the check that failed:

| Reason | Cause and fix |
| --- | --- |
| `dpop_proof_missing` | no `DPoP` header: send one proof per request |
| `dpop_proof_malformed` | not three dot-separated parts of JSON, several proofs in one header, or a `crit` header |
| `dpop_proof_type` | header `typ` is not exactly `dpop+jwt` (case matters) |
| `dpop_proof_algorithm` | `alg` is not in `dpop.algorithms` (`ES256`, `EdDSA` by default) |
| `dpop_proof_key` | the header `jwk` is absent, not a P-256 or Ed25519 public key, or has a private member |
| `dpop_proof_signature` | the proof is not signed by its own `jwk` |
| `dpop_proof_method` | `htm` is not the request's method |
| `dpop_proof_url` | `htu` is not `dpop.origin` plus the path (userinfo, another host or a trailing slash differ); check `origin`; behind a proxy that strips a path prefix, use `dpop.base` (origin plus prefix); over a WebSocket the `htu` is the `http(s)` URL, not `ws(s)` |
| `dpop_proof_iat` | `iat` is more than `maxAgeSec` old or more than `clockSkewSec` ahead: fix the client's clock, or make one proof per request |
| `dpop_proof_jti` | no `jti`, or one over 256 characters |
| `dpop_proof_ath` | `ath` is not the SHA-256 of this access token: the proof was made for another token, or for none |
| `dpop_proof_thumbprint` | the proof key is not the key the token is bound to (`cnf.jkt`) |
| `dpop_proof_replay` | this proof was already used: sign a new one (new `jti`) for every request, retries included |

### 401 reason `dpop_nonce`

`WWW-Authenticate: DPoP error="use_dpop_nonce"` and a `DPoP-Nonce` header. `dpop.nonce` is set and the
proof carries no valid nonce. Retry once with a new proof whose `nonce` claim is that header's value;
keep the latest `DPoP-Nonce` a response gives (a successful response carries one too when the nonce is
near its end). An expired nonce (older than `ttlMs`) is answered the same way with a fresh one.

### WebSocket closed with 4401 or 4403

`4401` (graphql-transport-ws "Unauthorized"): `auth.socket()` refused `connection_init`. The reason is
not sent to the client: it is one of the 401 reasons above, so reproduce it on HTTP. Frequent causes:
no `authorization` in the connection params, a `Bearer` token that has `cnf.jkt` (use `DPoP`), a
proof made for a `ws(s)://` URL or a `POST` (it is `GET` and the `http(s)` URL), a proof already used
(one proof for the handshake guard and again for `connection_init`), or a missing nonce.
`4403` (Forbidden): the token expired while the socket was open, or the app called `close()`
(for example for a disabled user). Reconnect with a fresh token. An operation sent on a socket past its token fails with `clavix: the token of this connection has expired` and closes it.

### 500 on a request with a DPoP proof

The replay store threw (`claim` rejected): Redis is down, or `redisDpopReplayStore` has no connection.
Every DPoP request fails with a 500 until it answers, on purpose: a proof is never accepted unchecked.
Check the Redis connection (`/ready`, the `connectRedis` handle); `Bearer` tokens without `cnf.jkt`
are not affected. `memoryDpopReplayStore` throws `memoryDpopReplayStore: full (use a shared store)`
past `maxEntries` live proofs: use a shared store.

### 403 `insufficient_scope`

```json
{ "error": "forbidden", "reason": "insufficient_scope", "scope": "invoices:write" }
```

The token is valid but lacks a scope `requireScope` asks for (all are required); `scope` lists them
and `WWW-Authenticate` repeats them. The client must request the scope from Clavix.

## Traps

### `/ready` stays 503 or flips back

`ready` is `false` while a `warm` issuer's keys are not loaded. Warm issuers are pinned and never
evicted, so check the issuer's discovery URL is reachable. See [Readiness and warm-up](guide/readiness.md).
