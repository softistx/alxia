# The principal and scopes

`auth.bearer()` is `@softistx/alxia-jwt`'s bearer guard with a schema: routes after it read a
`ClavixPrincipal` as `user`.

```ts
import { alxia } from '@softistx/alxia';
import { clavix, requireScope } from '@softistx/alxia-clavix';

const auth = clavix({ domain: 'clavix.example.com', audience: 'https://api.example.com' });

alxia()
	.get('/ping', ({ reply }) => reply(200, 'pong')) // open: declared before the guard
	.use(auth.bearer())
	.get('/me', ({ user, reply }) => reply(200, { tenant: user.tenant, roles: user.roles }))
	.post('/invoices', requireScope('invoices:write'), ({ user, reply }) => reply(201, { by: user.subject }))
	.listen(3000);
```

## `ClavixPrincipal`

| Field | From |
| --- | --- |
| `subject` | `sub` |
| `tenant` | the issuer: the slug of a pattern issuer, the mapped name of a listed one |
| `issuer` | `iss` |
| `clientId` | `client_id` |
| `scopes` | `scope` split on spaces, `[]` when absent |
| `roles` | `roles`, `[]` when absent |
| `claims` | the verified claims, untouched (`permissions`, `cnf`, …) |

`issuer` and `subject` together are the identity key of an account: `(iss, sub)`. Key an app's own
records on that pair (a `sub` is only unique within one issuer), and use it, never a value of your own
making, wherever another package asks who the user is: `@softistx/notify` keys its push subscriptions
and notices on exactly `(principal.issuer, principal.subject)`, so an app that derives another key
splits one person's notices in two.

A token with a missing or empty `sub`, `iss` or `client_id`, or a `scope`, `roles`, `permissions` or
`cnf` of the wrong shape, is a 401 `malformed`: the RFC 9068 profile refuses it before the principal is
built. Reason `claims` (with the `issues` listed, `iss` first) is only for an issuer that has no
tenant, one listed as an array: use `{ issuer: tenant }`. To read from a cookie
instead of the header: `auth.bearer({ cookie: 'access_token' })`.

## `requireScope`

`requireScope('a', 'b')` needs every scope and runs after `bearer()`. Without them it answers

```http
HTTP/1.1 403 Forbidden
www-authenticate: Bearer error="insufficient_scope", scope="a b"

{"error":"forbidden","reason":"insufficient_scope","scope":"a b"}
```

Under `alxia({ errors: 'problem' })` it is an RFC 9457 problem with `reason` and `scope` as
extensions. Scopes are non-empty strings without spaces or quotes; give at least one.

## 401 reasons

`missing` (no token), `malformed`, `issuer`, `audience`, `type`, `signature`, `algorithm`, `expired`,
`not_yet_valid`, `key`, `claims`, and with DPoP (RFC 9449): `dpop_required`,
`dpop_unsupported`, `dpop_malformed`, `dpop_unbound`, `dpop_proof_*` (the check of the proof that failed) and `dpop_nonce`.
The challenge follows the scheme: `Bearer error="invalid_token"` for a bearer token, `DPoP
error="invalid_token"`, `invalid_dpop_proof` or `use_dpop_nonce` (with `algs` and a `DPoP-Nonce`
header) for the DPoP ones. `keys_unavailable` (the issuer's keys cannot be fetched) is a `503`, not a 401. See [Troubleshooting](../troubleshooting.md).
