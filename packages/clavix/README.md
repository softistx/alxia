# @alxia/clavix

Verify the access tokens Clavix issues in an [alxia](https://www.npmjs.com/package/@alxia/core) API:
a multi-tenant issuer allow-list on the RFC 9068 profile of `@alxia/jwt`.

This package is in progress and not yet published. See the [roadmap](docs/roadmap.md).

```ts
import { clavix } from '@alxia/clavix';

const verifier = clavix({ domain: 'clavix.example', audience: 'https://api.example' });
const result = await verifier.verify(token); // { ok: true, claims } or { ok: false, reason }
```

Guard routes with the verifier's `bearer()`: the routes after it read a `ClavixPrincipal`
(`subject`, `tenant`, `issuer`, `clientId`, `scopes`, `roles`, `claims`) as `user`.
`requireScope(...)` answers a 403 `insufficient_scope` with its `WWW-Authenticate` challenge.

```ts
import { alxia } from '@alxia/core';
import { clavix, requireScope } from '@alxia/clavix';

const auth = clavix({ domain: 'clavix.example', audience: 'https://api.example' });

alxia()
	.use(auth.bearer())
	.get('/invoices', requireScope('invoices:read'), ({ user, reply }) => reply(200, { tenant: user.tenant }));
```

Report readiness with `warm`: `ready` resolves once the keys of those issuers are loaded
(always `true` with none), so `/ready` answers 503 until then.

```ts
import { alxia, health } from '@alxia/core';

const auth = clavix({ domain: 'clavix.example', audience: 'https://api.example', warm: ['https://acme.clavix.example'] });
alxia().plugin(health({ checks: { clavix: auth.ready } }));
```

Warm issuers share the `maxIssuers` cache with the others (at most `maxIssuers` may be warm): heavy traffic from other tenants can evict one, and the next probe then fetches its keys again.
