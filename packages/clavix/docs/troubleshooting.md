# Troubleshooting

Each entry is headed by the text you see: an exception thrown at startup by `clavix`, `requireScope`,
`clavixWebhooks`, `clavixMachine` or `clavixMachine.fromEnv` (`verify` never throws), the body of a 401, 403 or
503, the message of a `ClavixMachineError`, or the status the webhook receiver answers.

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
- [`TypeError: clavix: dpop.replay is required`](#typeerror-clavix-dpopreplay-is-required)
- [`TypeError: clavix: dpop.algorithms takes ES256, EdDSA or both`](#typeerror-clavix-dpopalgorithms-takes-es256-eddsa-or-both)
- [`TypeError: clavix: dpop.maxAgeSec must be a finite number above 0`](#typeerror-clavix-dpopmaxagesec-must-be-a-finite-number-above-0)
- [`TypeError: clavix: dpop.clockSkewSec must be a finite number, 0 or more`](#typeerror-clavix-dpopclockskewsec-must-be-a-finite-number-0-or-more)
- [`TypeError: clavix: the dpop nonce secret needs 16 characters`](#typeerror-clavix-the-dpop-nonce-secret-needs-16-characters)
- [`TypeError: clavix: the dpop nonce ttlMs must be a finite number above 0`](#typeerror-clavix-the-dpop-nonce-ttlms-must-be-a-finite-number-above-0)
- [`streamViewer` returns `null` for a DPoP token](#streamviewer-returns-null-for-a-dpop-token)
- [`Invalid CLAVIX_* environment`](#invalid-clavix_-environment)
- [`TypeError: clavixResource: scope is one token, without spaces or quotes`](#typeerror-clavixresource-scope-is-one-token-without-spaces-or-quotes)
- [`TypeError: requireScope: give scopes, each a non-empty token without spaces or quotes`](#typeerror-requirescope-give-scopes-each-a-non-empty-token-without-spaces-or-quotes)
- [`TypeError: clavixWebhooks: give secret or secretFile, one of them`](#typeerror-clavixwebhooks-give-secret-or-secretfile-one-of-them)
- [`TypeError: clavixWebhooks: secret N is not a valid whsec_ secret (...)`](#typeerror-clavixwebhooks-secret-n-is-not-a-valid-whsec_-secret-)
- [`TypeError: clavixWebhooks: give one whsec_ secret, or two while Clavix rolls it`](#typeerror-clavixwebhooks-give-one-whsec_-secret-or-two-while-clavix-rolls-it)
- [`clavix webhook secretFile is not there yet, answered 503`](#clavix-webhook-secretfile-is-not-there-yet-answered-503)
- [`clavix webhook <id> failed: clavixWebhooks: secret…`](#clavix-webhook-id-failed-clavixwebhooks-secret)
- [`TypeError: clavixMachine: give clientSecret or clientSecretFile, one of them`](#typeerror-clavixmachine-give-clientsecret-or-clientsecretfile-one-of-them)
- [`TypeError: clavixMachine: clientSecret is empty`](#typeerror-clavixmachine-clientsecret-is-empty)
- [`TypeError: clavixMachine: clientId is empty`](#typeerror-clavixmachine-clientid-is-empty)
- [`TypeError: clavixMachine: issuer is not a URL: …`](#typeerror-clavixmachine-issuer-is-not-a-url-)
- [`TypeError: clavixMachine: issuer must be an https URL: …`](#typeerror-clavixmachine-issuer-must-be-an-https-url-)
- [`TypeError: clavixMachine: clientSecretFile …`](#typeerror-clavixmachine-clientsecretfile-)
- [`TypeError: clavixMachine: CLAVIX_ISSUER is not set`](#typeerror-clavixmachine-clavix_issuer-is-not-set)
- [`TypeError: clavixMachine: CLAVIX_MACHINE_CLIENT_ID is not set`](#typeerror-clavixmachine-clavix_machine_client_id-is-not-set)
- [`TypeError: clavixMachine: CLAVIX_MACHINE_SECRET_FILE is not set`](#typeerror-clavixmachine-clavix_machine_secret_file-is-not-set)

**Responses**

- [`401 { "error": "unauthorized", "reason": "issuer" }`](#401-reason-issuer)
- [`401 … "reason": "audience"`](#401-reason-audience)
- [`401 … "reason": "type"`](#401-reason-type)
- [`401 … "reason": "missing"`](#401-reason-missing)
- [`401 … "reason": "signature"` or `"algorithm"`](#401-reason-signature-or-algorithm)
- [`401 … "reason": "malformed"`](#401-reason-malformed)
- [`401 … "reason": "claims"`](#401-reason-claims)
- [`401 … "reason": "expired"` or `"not_yet_valid"`](#401-reason-expired-or-not_yet_valid)
- [`401 … "reason": "key"`, and the 503 `keys_unavailable`](#401-reason-key-and-503-keys_unavailable)
- [`401 … "reason": "dpop_required"`, `"dpop_unsupported"`, `"dpop_malformed"` or `"dpop_unbound"`](#401-reason-dpop_required-dpop_unsupported-dpop_malformed-or-dpop_unbound)
- [`401 … "reason": "dpop_binding_required"`](#401-reason-dpop_binding_required)
- [`401 … "reason": "dpop_proof_*"`](#401-reason-dpop_proof_)
- [`401 … "reason": "dpop_nonce"`](#401-reason-dpop_nonce)
- [`500` on a request with a DPoP proof](#500-on-a-request-with-a-dpop-proof)
- [`503 { "error": "unavailable", "reason": "unavailable" }` from `clavixResource().viewer`](#503-unavailable-from-clavixresourceviewer)
- [`401 … "reason": "inactive"` from `clavixResource().viewer`](#401-inactive-from-clavixresourceviewer)
- [`403 { "error": "forbidden", "reason": "insufficient_scope" }`](#403-insufficient_scope)
- [`Clavix machine API: token_refused (invalid_client)`](#clavix-machine-api-token_refused-invalid_client)
- [`Clavix machine API: token_refused (temporarily_unavailable)`](#clavix-machine-api-token_refused-temporarily_unavailable)
- [`Clavix machine API: refused (USER_EXISTS)`](#clavix-machine-api-refused-user_exists)
- [`Clavix machine API: refused (INVITE_TOO_SOON)`](#clavix-machine-api-refused-invite_too_soon)
- [`Clavix machine API: refused (PENDING_INVITATIONS_LIMIT)`](#clavix-machine-api-refused-pending_invitations_limit)
- [`Clavix machine API: refused (SERVICE_UNAVAILABLE)`](#clavix-machine-api-refused-service_unavailable)
- [`Clavix machine API: refused (IMPORT_INVALID)`](#clavix-machine-api-refused-import_invalid)
- [`Clavix machine API: refused (RATE_LIMITED)`](#clavix-machine-api-refused-rate_limited)
- [`Clavix machine API: unreachable`](#clavix-machine-api-unreachable)
- [`Clavix machine API: invalid_response`](#clavix-machine-api-invalid_response)
- [`Webhook receiver: 401`](#webhook-receiver-401)
- [`Webhook receiver: 400`](#webhook-receiver-400)
- [`Webhook receiver: 405`](#webhook-receiver-405)
- [`Webhook receiver: 413`](#webhook-receiver-413)
- [`Webhook receiver: 500`](#webhook-receiver-500)
- [`Webhook receiver: 503`](#webhook-receiver-503)

**Traps**

- [The avatar shows initials for a user who has a picture](#the-avatar-shows-initials-for-a-user-who-has-a-picture)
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

### `Invalid CLAVIX_* environment`

`clavixEnv()` (from `@softistx/alxia-clavix/env`) throws a `ClavixEnvError` at start-up, one line per
refused variable, never a value or a path:

| Line | Fix |
| --- | --- |
| `CLAVIX_ISSUER: …` | an `https` URL (`http` on localhost outside production) |
| `CLAVIX_API_ORIGIN: …` | scheme and host only, no path or trailing slash; `https` in production |
| `CLAVIX_ISSUER`, `CLAVIX_AUDIENCE` or `CLAVIX_API_ORIGIN`: `required` | set it: the API verifies Clavix tokens (`resource: true`) |
| `CLAVIX_*_SECRET_FILE points at a directory, not a file` | the variable holds the path of the secret file; mount the file, not its folder |
| `… is readable by group or others (mode 644); restrict it to its owner, such as chmod 600` | `chmod 600` the file; Kubernetes: `defaultMode: 0400` on the secret volume; Compose or Swarm: `mode: 0400` on the secret |
| `… points at an empty file` | the client or machine secret file has no content: write the secret to it. An empty `CLAVIX_WEBHOOK_SECRET_FILE` is not an error: it counts as unset (webhooks off) and logs one warning |
| `… points at a file that does not exist or cannot be reached` or `cannot be read` | check the path and the file's owner and mode |
| `CLAVIX_ISSUER: required when … are set` | a client id or machine client needs the issuer it registered with |
| `… unset while … is set` | the client id and its secret file go together, as do the machine client's |

### `TypeError: clavixResource: scope is one token, without spaces or quotes`

`clavixResource({ scope })` takes one scope, such as `'api'`: a token the OAuth grammar allows (RFC 6749
section 3.3), with no space, quote or backslash. A value like `'read write'` is two scopes and would never
match one entry of the token's `scope`. Ask for several scopes with `requireScope('read', 'write')` on the
routes that need them, and keep `scope` for the one scope every token must carry.

### `TypeError: requireScope: give scopes, each a non-empty token without spaces or quotes`

`requireScope()` got no scope, or one with a space, a quote or a backslash. One argument per scope:
`requireScope('invoices:read', 'invoices:write')`, not `requireScope('invoices:read invoices:write')`.

### `TypeError: clavixWebhooks: give secret or secretFile, one of them`

Give exactly one of `secret` and `secretFile`.

```ts
clavixWebhooks({ secretFile: settings.webhookSecretFile, dedupe, resolve, on })
```

### `TypeError: clavixWebhooks: secret N is not a valid whsec_ secret (...)`

Secret number N (1 or 2) is not the `whsec_…` value Clavix shows when it creates the endpoint. The text in
parentheses is the verifier's own reason (a missing prefix, a bad base64, a length outside 24 to 64 bytes); it
never holds the value. Copy the secret whole, without quotes or a trailing line. The check runs when
`clavixWebhooks` is called, so a wrong secret stops the start-up and not the first delivery.

```ts
clavixWebhooks({ secret: 'whsec_…', dedupe, resolve, on })
```

### `TypeError: clavixWebhooks: give one whsec_ secret, or two while Clavix rolls it`

The receiver takes one secret, or two while Clavix rolls it. Remove the others.

```ts
clavixWebhooks({ secret: [oldSecret, newSecret], dedupe, resolve, on })
```

### `TypeError: clavixMachine: give clientSecret or clientSecretFile, one of them`

Give exactly one of `clientSecret` and `clientSecretFile`.

```ts
clavixMachine({ issuer, clientId, clientSecretFile })
```

### `TypeError: clavixMachine: clientSecret is empty`

The secret is an empty string, often an unset environment variable. Prefer `clientSecretFile`.

```ts
clavixMachine({ issuer, clientId, clientSecretFile })
```

### `TypeError: clavixMachine: clientId is empty`

`clientId` is blank: set `CLAVIX_MACHINE_CLIENT_ID`, or build the client with `clavixMachine.fromEnv`, which
names the variable when it is missing.

```ts
clavixMachine({ issuer, clientId: 'provisioner', clientSecretFile })
```

### `TypeError: clavixMachine: issuer is not a URL: …`

`issuer` must be the tenant's issuer URL.

```ts
clavixMachine({ issuer: 'https://acme.clavix.example.com', clientId, clientSecretFile })
```

### `TypeError: clavixMachine: issuer must be an https URL: …`

Only `https` is accepted, and `http` on localhost.

```ts
clavixMachine({ issuer: 'https://acme.clavix.example.com', clientId, clientSecretFile })
```

### `TypeError: clavixMachine: clientSecretFile …`

Same as the webhook secret file: missing, empty, or readable by group or others, with the same endings but
for `clientSecretFile`. Run `chmod 600`.

```ts
clavixMachine({ issuer, clientId, clientSecretFile: '/run/secrets/clavix_machine' })
```

### `TypeError: clavixMachine: CLAVIX_ISSUER is not set`

`clavixMachine.fromEnv(env)` got a `ClavixEnv` with no issuer. Set `CLAVIX_ISSUER`, and call
`clavixEnv({ resource: true })` so the machine variables are read too.

```ts
const machine = clavixMachine.fromEnv(clavixEnv({ resource: true }));
```

### `TypeError: clavixMachine: CLAVIX_MACHINE_CLIENT_ID is not set`

`fromEnv` found no machine client. Register a confidential client with the `clavix:users` scope in Clavix and
set its id in `CLAVIX_MACHINE_CLIENT_ID`.

```ts
const machine = clavixMachine.fromEnv(clavixEnv({ resource: true }));
```

### `TypeError: clavixMachine: CLAVIX_MACHINE_SECRET_FILE is not set`

`fromEnv` found no secret file. Set `CLAVIX_MACHINE_SECRET_FILE` to the path of a `0600` file holding the
client's secret.

```ts
const machine = clavixMachine.fromEnv(clavixEnv({ resource: true }));
```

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

### 401 reason `key`, and 503 `keys_unavailable`

`key`: no published key matches the token's `kid` (after one refetch). `keys_unavailable`: the issuer's
keys could not be fetched and none is cached; the guard answers `503 {"error":"unavailable","reason":"keys_unavailable"}` with no
`WWW-Authenticate` (never a 401, so a BFF does not read it as an expired session). Check that the issuer's discovery document is reachable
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

### 401 reason `dpop_binding_required`

`clavixResource({ requireDpop: true })` received a token with no `cnf.jkt`, under `Bearer` or `DPoP`.
The client asked for its token without a DPoP proof: register it at Clavix with DPoP required and have it
send a proof to `/token`. An API that must also accept plain bearer tokens leaves `requireDpop` out.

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
| `dpop_proof_url` | `htu` is not `dpop.origin` plus the path (userinfo, another host or a trailing slash differ); check `origin`, and a proxy that rewrites the path ([#993](https://github.com/softistx/alxia/issues/993)) |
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

### 500 on a request with a DPoP proof

The replay store threw (`claim` rejected): Redis is down, or `redisDpopReplayStore` has no connection.
Every DPoP request fails with a 500 until it answers, on purpose: a proof is never accepted unchecked.
Check the Redis connection (`/ready`, the `connectRedis` handle); `Bearer` tokens without `cnf.jkt`
are not affected. `memoryDpopReplayStore` throws `memoryDpopReplayStore: full (use a shared store)`
past `maxEntries` live proofs: use a shared store.

### `streamViewer` returns `null` for a DPoP token

`clavixResource().streamViewer(request)` answers `null` for a token bound to a key (`cnf.jkt`) on a
request the `viewer` guard never accepted, with or without a proof header: the proof is checked once, by
the guard, and `streamViewer` trusts it only for that very `Request` object (see
[Long-lived streams](guide/security.md#long-lived-streams)). Three causes:

- **A copied `Request`.** `new Request(request)` or a clone is not the object the guard saw. Over
  WebSocket, graxia runs each operation on a copy, so the `request` of alxia-graphql's `context` factory
  (`GraphQLContextInit`) is never proven: pass `serverContext.request`, the upgrade request the guard saw.
  Over HTTP and SSE both are the same object.
- **A route `carries` excludes.** `carries(request)` returned `false`, so `viewer` skipped it. Make
  `carries` accept the stream's path, or authenticate that route another way.
- **A socket declared before `.use(resource.viewer)`.** The guard never ran on it. Declare
  `.use(resource.viewer)` before the GraphQL and socket routes.

An unbound token (`Bearer`) needs no guarded request, and a wrong scheme (`Bearer` for a bound token)
is `null` too.

### 503 `unavailable` from `clavixResource().viewer`

```json
{ "error": "unavailable", "reason": "unavailable" }
```

The replay store (Redis) or the app's `viewerOf` threw, so the request was not judged. It is an
outage, not a refusal: check the store, and the `onError` log. With the bare `bearer()` guard the same
failure is a 500; `clavixResource` answers a 503. A 503 `keys_unavailable` is the issuer's keys.

### 401 `inactive` from `clavixResource().viewer`

`viewerOf` returned `null`: the token is valid but the app's account is disabled or erased. There is
no `WWW-Authenticate`, since a new token would not help.

### 403 `insufficient_scope`

```json
{ "error": "forbidden", "reason": "insufficient_scope", "scope": "invoices:write" }
```

The token is valid but lacks a scope `requireScope` asks for (all are required); `scope` lists them
and `WWW-Authenticate` repeats them. The client must request the scope from Clavix.

### `Clavix machine API: token_refused (invalid_client)`

Clavix refused the client: a wrong id or secret, a client without the `clavix:users` scope, or the wrong issuer. `error.code` is the OAuth error. Fix the credentials; retrying does not help.

### `Clavix machine API: token_refused (temporarily_unavailable)`

The token endpoint is limiting the client or cannot answer for now. The same holds for `token_refused (slow_down)`, and for any `token_refused` whose `error.status` is 408 or 429, with or without a code. `error.retryable` is true: call again, after `error.retryAfterMs` when it is set, with a bounded number of tries. Do not drop a queued job on it. Versions up to 0.16.0 reported these as not retryable.

```ts
try {
	await machine.ensureUserByEmail({ email });
} catch (error) {
	if (error instanceof ClavixMachineError && error.retryable) {
		return retryLater(error.retryAfterMs ?? 5_000);
	}
	throw error;
}
```

### `Clavix machine API: token_refused (invalid_scope)`

The `scope` option asks for a scope the client was not granted, usually `clavix:users.read` through `CLAVIX_MACHINE_SCOPE`. Re-run Clavix's provisioning so the client holds it, or drop the override:

```ts
// the client holds only clavix:users: the default scope
clavixMachine.fromEnv(env);
// the client holds both, after provisioning
clavixMachine.fromEnv(env, { scope: CLAVIX_MACHINE_SCOPE });
```

### `Clavix machine API: refused (FORBIDDEN)`

Clavix understood the call and refused it. On `user()` the token was asked without `clavix:users.read`: build the client with the read scope. FORBIDDEN also answers a call that reaches for a user of another tenant, since a machine client acts on its own tenant only; check the `issuer` and the id.

```ts
const machine = clavixMachine.fromEnv(env, { scope: CLAVIX_MACHINE_SCOPE });
await machine.user({ id });
```

### `Clavix machine API: refused (USER_EXISTS)`

The address already has an account in the tenant (`inviteUser`, `createUser`). Treat it as success, or use `ensureUserByEmail`, which answers the existing `sub`.

### `Clavix machine API: refused (INVITE_TOO_SOON)`

The address was invited a moment ago. It is retryable: wait `error.retryAfterMs` when it is set (otherwise a few minutes) before inviting again, rather than inviting in a loop.

### `Clavix machine API: refused (PENDING_INVITATIONS_LIMIT)`

The tenant holds the most pending invitations it allows. It is not retryable as is: wait for invitations to be accepted or to expire, then invite again.

### `Clavix machine API: refused (SERVICE_UNAVAILABLE)`

Clavix could not take the call now. For `importUsers` and `ensureUserByEmail` the usual cause is the tenant's import lock: another import is running and a second does not wait. It is retryable: call again after a short delay, with a bounded number of tries (see the example in [Managing users with the machine client](guide/machine-users.md#ensureuserbyemail-is-an-import)).

### `Clavix machine API: refused (IMPORT_INVALID)`

`importUsers` (or `ensureUserByEmail`) refused a row: a bad address, an `externalId` outside 1 to 200 characters, a repeated one, or more than 500 rows. Nothing was imported (all or nothing). Fix the input; retrying the same rows fails again.

### `Clavix machine API: refused (RATE_LIMITED)`

Clavix is limiting the client. Imports have their own budget (10 an hour per machine client), so a loop of `ensureUserByEmail` runs into it first. `error.retryable` is true and `error.retryAfterMs` carries `Retry-After`: wait that long, then call again, and keep the `sub` you were given instead of asking again.

### `Clavix machine API: unreachable`

Clavix did not answer within `timeoutMs` (default 10 s) or the connection failed. It is retryable; check the issuer's host and the network.

### `Clavix machine API: invalid_response`

Clavix answered something the client does not understand: a proxy page, or a version mismatch. The message carries no body; check that the issuer URL is Clavix and not a proxy.

### `Webhook receiver: 401`

The signature does not match, or its timestamp or a header is wrong. Check that the secret is the endpoint's current one (while Clavix rolls it, give both), that no proxy changed the body before the receiver read it (give it the raw body), and that the server clock is within `tolerance` (300000 ms) of Clavix's. Clavix retries.

### `Webhook receiver: 400`

The body is not JSON, or not an event this receiver knows the shape of (a user event with a `sub`), or, with `order`, a `user.disabled` or `user.enabled` with no valid `timestamp` (logged as `no valid timestamp, refused`). Clavix stops retrying after its limit; read `onLog`.

### `Webhook receiver: 405`

The request was not a `POST` (`allow: POST`). Clavix posts; nothing else is accepted.

### `Webhook receiver: 413`

The body is over `maxBytes` (default 65536). A genuine event is far smaller: check what is posting. Raise `maxBytes` only if a proxy adds to the body.

### `Webhook receiver: 500`

`resolve`, `unlinked` or a handler threw, the `secretFile` is unsafe or malformed, `dedupe.claim` threw, or the verification itself threw an unexpected error (the last goes through `onLog`). The claim was released, so Clavix's retry runs the handler again: keep handlers idempotent and fix the cause named in the log.

### `clavix webhook secretFile is not there yet, answered 503`

`secretFile` is read when the first request arrives, not at start-up. While the file is missing, empty or a
directory the receiver answers 503 with `retry-after: 30` and logs this line. Clavix retries, and the next
request reads the file again: mount or write the file. Only a missing path, a directory or an empty file
answers 503; for a 503 that never clears, check the path.

```ts
clavixWebhooks({ secretFile: '/run/secrets/clavix_webhook', dedupe, resolve, on })
```

### `clavix webhook <id> failed: clavixWebhooks: secret…`

The file is there but unsafe or malformed, so the receiver answers 500. The log line ends with one of
`is readable by group or others (mode …); restrict it to its owner, such as chmod 600`, `does not point at a
regular file`, `points at a file that does not exist or cannot be reached` (a permission error on the path, such as
a parent folder you cannot enter), `points at a file that cannot be read: check its permissions` or `secret N is not a valid
whsec_ secret (...)`. Fix the file (`chmod 600`, one whole `whsec_` value); it is read again on the next
request.

```sh
chmod 600 /run/secrets/clavix_webhook
```

### `Webhook receiver: 503`

The `secretFile` is not there yet (see above), or the same delivery, or with `order` another delivery for the same user, is still being processed by another call (`retry-after: 30`), under a claim not yet past `leaseMs` (5 minutes). Clavix retries; if it never clears, a handler runs longer than `leaseMs`: raise it. See [Receiving Clavix webhooks](guide/receiving-webhooks.md#what-the-receiver-answers).

## Traps

### `/ready` stays 503 or flips back

`ready` is `false` while a `warm` issuer's keys are not loaded. Warm issuers are pinned and never
evicted, so check the issuer's discovery URL is reachable. See [Readiness and warm-up](guide/readiness.md).

### The avatar shows initials for a user who has a picture

The picture route answers 404 or 503 and the page falls back to initials. Open `/media/accounts/<id>/picture?v=1` signed in on the app's origin and read the status:

- **302 to the sign-in**: the BFF has no session; sign in first.
- **404**: `authorize` returned `false` for that viewer and account; the user has no picture in Clavix; the picture's URL is not on the issuer's origin (add its host to `allowedOrigins`); it is an SVG or not an image; or it is over `maxBytes`. The machine client also answers "no user" without `clavix:users.read`: build it with `scope: CLAVIX_MACHINE_SCOPE`.
- **503** with `retry-after`: Clavix or the picture's host is unreachable.
- **502 or 404 from the BFF while the API route works**: the relay points at another path. Both halves use `/media/accounts/:accountId/picture`; check `upstream`, and that the app's route file matches the path.

Build the `src` with `accountPictureUrl`, never by hand. See [Serving account pictures](guide/account-pictures.md).
