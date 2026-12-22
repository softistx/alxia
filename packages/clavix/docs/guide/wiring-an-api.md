# Wiring an API to Clavix

An API that moves to Clavix as its identity provider writes three things: its environment, a resource,
and a mapping from the verified token to its own viewer. The package does the rest.

## 1. The environment

`@softistx/alxia-clavix/env` reads the `CLAVIX_*` variables once, at start-up. A wrong or partial set
stops the process with one `ClavixEnvError` that names every refused variable (never a value or a path).
It needs `zod`, an optional peer of the package.

```ts
import { clavixEnv } from '@softistx/alxia-clavix/env';

// the API verifies Clavix access tokens: issuer, audience and origin are required
export const clavixSettings = clavixEnv({ resource: true });
```

| Variable | Field | Meaning |
| --- | --- | --- |
| `CLAVIX_ISSUER` | `issuer` | the tenant's issuer, `https` (`http` on localhost outside production) |
| `CLAVIX_AUDIENCE` | `audience` | the API's identifier at Clavix: a token's `aud` must contain it |
| `CLAVIX_API_ORIGIN` | `origin` | the public origin of the API (scheme and host, no path), what a DPoP proof's `htu` starts with; `https` in production |
| `CLAVIX_SCOPE` | `scope` | the scope every token must carry (optional; the option also takes a list, of which a token needs one) |
| `CLAVIX_CLIENT_ID`, `CLAVIX_CLIENT_SECRET_FILE` | `clientId`, `clientSecretFile` | the client registered with Clavix, for "Sign in with Clavix": both or neither |
| `CLAVIX_WEBHOOK_SECRET_FILE` | `webhookSecretFile` | the webhook signing secret (optional) |
| `CLAVIX_MACHINE_CLIENT_ID`, `CLAVIX_MACHINE_SECRET_FILE` | `machineClientId`, `machineSecretFile` | the machine client that calls Clavix's management API: both or neither |

- A `*_FILE` variable holds the **path** of a file, never the secret. It is refused, by name, when it
  points at a directory, a missing or unreadable file, an empty one, or one readable by group or others (use `chmod 600`, see below). The content is read only to check
  it is not blank; `clavixEnv()` returns the paths.
- **`CLAVIX_WEBHOOK_SECRET_FILE` alone tolerates an empty (or whitespace-only) file**: a placeholder mounted before
  the webhook is provisioned counts as unset, so `webhookSecretFile` is `undefined` (webhooks off) and one warning
  names the variable and the path, never the content. A missing file, a directory or a loose mode are still refused,
  and so are an empty client or machine secret file.
- **Mounting the secret**: the mode must be owner-only. The error is
  `CLAVIX_CLIENT_SECRET_FILE is readable by group or others (mode 644); restrict it to its owner, such as chmod 600`.
  On Kubernetes set `defaultMode: 0400` on the secret volume; on Docker Compose or Swarm set `mode: 0400`
  on the secret (the file must also belong to the user the API runs as).
- An empty variable counts as unset.
- `production` (default: `NODE_ENV === 'production'` of the source) requires an `https` origin.
- `source` replaces `process.env`, for a spec.

To keep one `z.object` for the whole app, compose the shape instead; the cross-variable rules stay
`clavixEnv()`'s:

```ts
import { clavixEnvShape } from '@softistx/alxia-clavix/env';
import { z } from 'zod';

const env = z.object({ PORT: z.coerce.number(), ...clavixEnvShape() }).parse(process.env);
```

## 2. The resource

```ts
import { alxia } from '@softistx/alxia';
import { clavixResource } from '@softistx/alxia-clavix';
import { redisDpopReplayStore } from '@softistx/alxia-redis';
import { connectRedis } from '@softistx/redis';

const redis = await connectRedis(Bun.env['REDIS_URL']!);
// `accounts` stands for the app's own store of accounts
const resource = clavixResource({
	issuer: clavixSettings.issuer,
	audience: clavixSettings.audience,
	origin: clavixSettings.origin,
	scope: clavixSettings.scope,
	replay: redisDpopReplayStore(redis.client, { name: 'myapp:dpop' }), // shared by every instance
	viewerOf: async (principal) => {
		const account = await accounts.find(principal.subject);
		return account?.active === false ? null : { id: principal.subject, name: account?.name ?? '' };
	},
});

alxia()
	.use(resource.viewer)
	.get('/me', ({ viewer, reply }) => reply(200, { viewer }))
	.listen(3000);
```

`viewerOf(principal)` is all the app writes. It gets the verified `ClavixPrincipal` (`subject`, `tenant`,
`issuer`, `scopes`, `claims`, …), and returns the app's viewer, or `null` for an account that is inactive
(disabled, erased).

Both the `viewer` guard and `streamViewer` pass the full principal. A `viewerOf` shared with code that has
only a token's claims is typed on `ClavixSubject` (`issuer`, `subject`, `scopes`: the fields every path
provides) and passed as it is, without a cast: `viewerOf: (who: ClavixSubject) => viewers.find(who.issuer, who.subject)`.

`resource.viewer` is a middleware that adds `viewer` (typed `Viewer | null`) to every route after it:

| Request | Answer |
| --- | --- |
| no `Authorization` header (or a route `carries` excludes) | goes on, `viewer: null`; a route that needs one refuses |
| a token or proof the guard refuses | 401 with the guard's `reason` (`signature`, `expired`, `dpop_proof_replay`, …), its `WWW-Authenticate` and `DPoP-Nonce` |
| a valid token with none of `scope` (one token, or a list of tokens with no spaces) | 403 `insufficient_scope`, with its `WWW-Authenticate` challenge |
| `viewerOf` returns `null` | 401 `inactive`, no challenge: refreshing the token would not help |
| the issuer's keys cannot be fetched | 503 `keys_unavailable` |
| the replay store or `viewerOf` throws | 503 `unavailable`, after `onError(error)` |
| a route or resolver throws after the viewer is known | not caught here: it is the route's error, never an outage |

A 503 is never a 401: a BFF reads a 401 as an expired session and signs everyone out.

Options beyond the four above:

- `carries(request)`: the routes that carry a viewer; the others (probes, webhooks) go on anonymous and
  their `Authorization` header is not read. Every route by default.
- `body({ status, reason })`: the JSON body of every refusal, in the API's own error shape, also under `alxia({ errors: 'problem' })`. Left out, the
  guard's `{ error, reason }` is kept, and RFC 9457 problems under `alxia({ errors: 'problem' })`.
- `onError(error)`: log what a store or `viewerOf` threw.
- `nonce`: a `hmacDpopNonce(...)` server nonce for the proofs.
- `requireDpop: true`: only DPoP-bound tokens are accepted, see [Requiring DPoP](security.md#requiring-dpop).
  Off by default: an unbound token passes as `Bearer`.
- `tenant`: the tenant name of the issuer (the first label of its host by default).

## 3. Streams and readiness

```ts
import { health } from '@softistx/alxia';

alxia().plugin(health({ checks: { clavix: resource.ready } }));

// a subscription or a WebSocket upgrade, from its own request
const viewer = await resource.streamViewer(request);
```

`streamViewer(request)` re-checks the token alone: signature, `iss`, `aud`, `exp`, the `scope` option, then
`viewerOf`. It never reads the DPoP proof or the replay store again: the `viewer` guard checked the proof,
and spent its `jti`, when the stream's HTTP request started, so a second proof check would refuse every
stream.

Pass it the `Request` object the guard accepted, never a copy: a token bound to a key (`cnf.jkt`) is
accepted only on that one. In alxia-graphql's `context` factory (`GraphQLContextInit`) that is
`serverContext.request`; over WebSocket the factory's own `request` is a per-operation copy. The rule and its reasons are in
[Long-lived streams](security.md#long-lived-streams).

It answers `null` for any refusal: a missing, expired or out-of-scope token, a wrong scheme, an
unavailable key set or an inactive account (the stream ends and the client resubscribes). A `viewerOf`
that throws propagates, so the caller decides what a stream does then. A client that sends the token in a
connection message, not in the upgrade request's headers, is
[#999](https://github.com/softistx/alxia/issues/999).

## Types

`ClavixResource<Viewer>`, `ClavixResourceOptions<Viewer>`, `ClavixViewerContext<Viewer>` (what a route
reads: `{ viewer: Viewer | null }`), `ClavixViewerMiddleware<Viewer>`, `ClavixRefusal`, `ViewerOf<Viewer>`, `ClavixSubject`;
from `/env`: `ClavixEnv`, `ClavixResourceEnv`, `ClavixEnvOptions`, `ClavixEnvIssue`, `ClavixEnvSource`, `ClavixEnvError`.

## Development without Redis

`memoryDpopReplayStore()` (exported by this package) keeps replayed proofs in the process. It is for
development and tests only: with two instances, or after a restart, a proof can be replayed. Use it when
Redis is absent instead of writing a fallback of your own; production keeps `redisDpopReplayStore`.

## Behind a proxy

`origin` is configuration, never read from `Host` or `X-Forwarded-*`. A proxy that strips a path prefix
is [#993](https://github.com/softistx/alxia/issues/993); `clavixResource` passes `origin` to `dpop` and gets that
fix when it ships.
