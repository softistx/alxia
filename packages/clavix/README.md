# @alxia/clavix

Verify the access tokens Clavix issues in an [alxia](https://www.npmjs.com/package/@alxia/core) API:
a multi-tenant issuer allow-list on the RFC 9068 profile of `@alxia/jwt`.

This package is in progress and not yet published. See the [roadmap](docs/roadmap.md).

```ts
import { clavix } from '@alxia/clavix';

const verifier = clavix({ domain: 'clavix.example', audience: 'https://api.example' });
const result = await verifier.verify(token); // { ok: true, claims } or { ok: false, reason }
```
