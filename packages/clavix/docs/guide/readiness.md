# Readiness and warm-up

Keys are fetched from an issuer on the first token it signs. To have a probe say "not ready" until
important issuers' keys are loaded, list them in `warm` and give `auth.ready` to `health`:

```ts
import { alxia, health } from '@softistx/alxia';
import { clavix } from '@softistx/alxia-clavix';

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

Every warm issuer must be allowed by the same rules as a token's issuer; `clavix` throws a `TypeError`
at startup otherwise.

## Pinned issuers

Warm issuers are pinned: their key sets live outside the `maxIssuers` cache and the probation cache,
are never evicted, and are not counted against `maxIssuers`. Traffic from other tenants, forged
issuers included, cannot push them out. Keep `warm` to the issuers you must serve at once.
