# Issuers and tenants

`clavix` reads the token's `iss` without verifying anything, only to decide whether that issuer is
allowed. An allowed issuer's keys are fetched (OpenID discovery) and the token is verified with them;
a refused one is `issuer`, with no network call.

```ts
import { clavix } from '@softistx/alxia-clavix';

const auth = clavix({
	domain: 'clavix.example.com',
	issuers: { 'https://login.customer.example.org': 'customer' },
	audience: 'https://api.example.com',
});

auth.tenantOf('https://acme.clavix.example.com'); // 'acme'
auth.tenantOf('https://login.customer.example.org'); // 'customer'
auth.tenantOf('https://evil.example.net'); // undefined
```

## The pattern

With `domain: 'clavix.example.com'`, an issuer is allowed when it is exactly
`https://<label>.clavix.example.com`:

- one DNS label in front of the domain, lowercase ASCII letters, digits and hyphens;
- no port, userinfo, path, query, fragment, trailing slash or trailing dot;
- `https` only.

`domain` must be dedicated to Clavix tenants: every `https://<label>.<domain>` is trusted, so no other
host may live under it (a third-party `status.` or `docs.` host, or a dangling CNAME, would become a
trusted issuer). Other hosts go in `issuers`.

The label is the tenant. `domain` is trimmed, lowercased, and a leading or trailing dot is dropped;
it must be an ASCII DNS name of two labels or more.

Refused look-alikes, each `issuer`:

| Issuer | Why |
| --- | --- |
| `https://a.b.clavix.example.com` | two labels |
| `https://clavix.example.com` | no tenant label |
| `https://acme.clavix.example.com/` | trailing slash |
| `https://acme.clavix.example.com:8443` | port |
| `https://acme.clavix.example.com.evil.net` | the domain is not the suffix |
| `https://evilclavix.example.com` | no dot before the domain |
| `https://Acme.clavix.example.com` | upper case (the issuer is compared as written; the token's `iss` is never lowercased) |
| `https://xn--acme-9ua.clavix.example.com` | punycode (IDN) label |
| `http://acme.clavix.example.com` | not https |

## Custom domains

A tenant on its own domain is not covered by the pattern. List it in `issuers`: as an array, or as
`{ issuer: tenant }` to name the tenant it stands for. A listed issuer is compared byte for byte, so
list the exact string the token carries. Listed without a tenant (an array), it is verified but has no
tenant: `tenantOf` answers `undefined`, and `bearer()` answers 401 `claims` (the issuer has no tenant, `issues[0].path` is `['iss']`),
so use the map form for any issuer that signs in users.

`issuers` accepts `https` URLs, and `http` for `localhost`, `127.0.0.1` and `[::1]` (tests).

## Bounding the keys kept

Each allowed issuer gets its own key cache, in one of three places:

- `warm` issuers are pinned: never evicted, not counted in `maxIssuers`;
- an issuer met for the first time waits in a probation cache (`probation`, `min(maxIssuers, 16)` by
  default), where forged issuers only push each other out;
- once a token from it verifies, it moves to the `maxIssuers` cache (default 100), which keeps the most
  recently used ones; the least recently used is dropped past it and fetched again on its next token. See
[Readiness and warm-up](readiness.md) and [Security notes](security.md).
