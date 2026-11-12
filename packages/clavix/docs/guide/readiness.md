# Readiness and warm-up

Keys are fetched from an issuer on the first token it signs. To have a probe say "not ready" until
important issuers' keys are loaded, list them in `warm` and give `auth.ready` to `health`:

```ts
import { alxia, health } from '@alxia/core';
import { clavix } from '@alxia/clavix';

const auth = clavix({
	domain: 'clavix.example.com',
	audience: 'https://api.example.com',
	warm: ['https://acme.clavix.example.com', 'https://globex.clavix.example.com'],
});

alxia().plugin(health({ checks: { clavix: auth.ready } })).listen(3000);
```

`ready()` resolves `true` once every warm issuer's key set is loaded (fresh within `cacheMs`, or stale
within `staleMs`), `false` otherwise, and never throws. Calling it is what loads the keys, so the
probe itself warms them. With no `warm` issuer it is always `true`: a probe cannot wait for tenants it
does not know.

Every warm issuer must be allowed by the same rules as a token's issuer, and there may be at most
`maxIssuers` of them; `clavix` throws a `TypeError` at startup otherwise.

## The eviction caveat

Warm issuers share the `maxIssuers` cache with all the others. Traffic from other tenants can push a
warm issuer out; the next `ready()` fetches its keys again and, if the fetch fails, answers `false`
until it succeeds. Keep `maxIssuers` comfortably above the number of tenants you serve, or keep `warm`
short.
