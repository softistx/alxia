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
- [`TypeError: clavix: the tenant of … is empty`](#typeerror-clavix-the-tenant-of--is-empty)
- [`TypeError: clavix: warm lists more issuers than maxIssuers`](#typeerror-clavix-warm-lists-more-issuers-than-maxissuers)
- [`TypeError: clavix: warm issuer … is not allowed`](#typeerror-clavix-warm-issuer--is-not-allowed)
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
- [`403 { "error": "forbidden", "reason": "insufficient_scope" }`](#403-insufficient_scope)

**Traps**

- [`/ready` stays 503 or flips back](#ready-stays-503-or-flips-back)

## Startup

### `TypeError: clavix: give domain, issuers, or both`

Neither `domain` nor `issuers` was given, so no issuer could ever be allowed.

```ts
import { clavix } from '@alxia/clavix';

clavix({ domain: 'clavix.example.com', audience: 'https://api.example.com' });
```

### `TypeError: clavix: audience is required`

`audience` is missing or empty. Give the API's identifier, the one clients request tokens for (the
"Resource identifier" in Clavix). A token's `aud` must contain it exactly.

```ts
import { clavix } from '@alxia/clavix';

clavix({ domain: 'clavix.example.com', audience: 'https://api.example.com' });
```

### `TypeError: clavix: maxIssuers must be a positive integer`

`maxIssuers` was `0`, negative, fractional or `NaN`. Leave it out for 100, or give an integer of 1 or more.

### `TypeError: clavix: domain must be an ASCII DNS name such as "clavix.example", got …`

`domain` has fewer than two labels, a label that is empty, too long or has characters other than
letters, digits and hyphens, or an `xn--` label. Give the bare domain, with no scheme, port or path
(a leading or trailing dot is dropped).

```ts
import { clavix } from '@alxia/clavix';

clavix({ domain: 'clavix.example.com', audience: 'https://api.example.com' }); // not 'https://clavix.example.com'
```

### `TypeError: clavix: issuer is not a URL: …`

An entry of `issuers` does not parse as a URL. Give the full issuer, as the token carries it.

### `TypeError: clavix: issuer must be an https URL: …`

An entry of `issuers` is not `https`. Only `http` on `localhost`, `127.0.0.1` or `[::1]` is accepted,
for tests.

### `TypeError: clavix: the tenant of … is empty`

In the `{ issuer: tenant }` form a tenant is `''`. Name it, or use the array form for an issuer with no tenant.

### `TypeError: clavix: warm lists more issuers than maxIssuers`

`warm` has more entries than the key cache holds, so they could never all be loaded. Raise `maxIssuers`
or shorten `warm`.

### `TypeError: clavix: warm issuer … is not allowed`

A `warm` entry fails the rules a token's issuer would: it is neither listed in `issuers` nor
`https://<one label>.<domain>`. Check for a trailing slash or a port.

```ts
import { clavix } from '@alxia/clavix';

clavix({
	domain: 'clavix.example.com',
	audience: 'https://api.example.com',
	warm: ['https://acme.clavix.example.com'], // no trailing slash
});
```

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

No `Authorization: Bearer <token>` header (and no cookie, when `bearer({ cookie })` is set). The client must send the access token.

### 401 reason `signature` or `algorithm`

`signature`: the token was not signed by a key the issuer publishes (tampered, or signed by another issuer). `algorithm`: its `alg` is not one the verifier accepts (`none` and `HS*` are always refused; see `algorithms`). Ask the client to request a fresh token from Clavix.

### 401 reason `malformed`

The value is not a three-part JWT, its payload is not JSON with a string `iss`, or an RFC 9068 claim
(`iss`, `aud`, `exp`, `iat`, `sub`, `client_id`, `jti`) is missing. Check the header sends
`Authorization: Bearer <token>` with nothing else around the token.

### 401 reason `claims`

The signature held, but the principal could not be built: `sub`, `iss` or `client_id` is empty, `scope`
is not a string, `roles` is not an array of strings, or the issuer has no tenant (listed in `issuers`
as an array). The body's `issues` names each. Use `{ issuer: tenant }` for such an issuer.

### 401 reason `expired` or `not_yet_valid`

The token's `exp` has passed, or its `nbf` is in the future. Refresh the token, or check the
clocks; `clockTolerance` (seconds) allows for small skew.

### 401 reason `key` or `keys_unavailable`

`key`: no published key matches the token's `kid` (after one refetch). `keys_unavailable`: the issuer's
keys could not be fetched and none is cached. Check that the issuer's discovery document is reachable
from the API (egress, DNS, `timeoutMs`). See
[`@alxia/jwt`'s JWKS guide](https://github.com/softistx/alxia/blob/develop/packages/jwt/docs/guide/jwks.md).

### 403 `insufficient_scope`

```json
{ "error": "forbidden", "reason": "insufficient_scope", "scope": "invoices:write" }
```

The token is valid but lacks a scope `requireScope` asks for (all are required); `scope` lists them
and `WWW-Authenticate` repeats them. The client must request the scope from Clavix.

## Traps

### `/ready` stays 503 or flips back

`ready` is `false` while a `warm` issuer's keys are not loaded, and again after one is evicted by
traffic from other tenants (they share `maxIssuers`). Raise `maxIssuers`, shorten `warm`, and check
the issuer's discovery URL is reachable. See [Readiness and warm-up](guide/readiness.md).
