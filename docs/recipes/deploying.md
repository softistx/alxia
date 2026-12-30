# Deploy with Docker

**The problem.** You want an image that is small, starts fast, runs as an
unprivileged user, holds nothing it does not need, stops on `docker stop`
without a reset, and behaves in production as it was tested: the dev
conveniences off, the configuration from the environment, the secrets not in
the image.

Every template of `bunx @softistx/alxia-create` writes a `Dockerfile` that does this.
This recipe reads it, rule by rule, so you can write your own.

## The rules

1. **Build in a build stage.** `bun run build` runs on `oven/bun:1.5.0`, with
   every dependency installed, from a frozen lockfile.
2. **The final image holds the build output only**: no `node_modules`, no
   sources. `bun build --target=bun` bundles the app and its dependencies
   into one file, `dist/server.js` (`dist/index.js` for `minimal`); that file
   is all the image needs.
3. **The final stage is `oven/bun:1.5.0-alpine`**, the build stages stay on
   `oven/bun:1.5.0`. A bundle is JavaScript, which runs the same on musl. A
   dependency with a native addon built for glibc needs `oven/bun:1.5.0` there.
4. **`NODE_ENV=production`** in the final image.
5. **A non-root user** (`USER bun`, the image's own) and **`--no-install`**:
   with no `node_modules`, Bun would otherwise fetch a package the build
   left out from the registry at startup, where it fails.
6. **The server is process 1**, in the exec form of `CMD`, so the signal
   reaches it ([graceful shutdown](health-and-shutdown.md)).
7. **The registry token is a BuildKit secret, never a layer.** `npm_token`
   is the read token of a private `@softistx` registry. It is optional:
   without it the install is anonymous and fetches public packages. With it,
   the `RUN` mounts it, writes it to `$HOME/.bunfig.toml`, installs and
   removes the file in the same `RUN`, so the token lands in no layer. Pass
   it with `docker build --secret id=npm_token,env=NPM_TOKEN .`, or in a
   compose file (`environment:` needs Docker Compose 2.23.1 or later):

   ```yaml
   services:
     app:
       build:
         context: .
         secrets: [npm_token]
   secrets:
     npm_token:
       environment: NPM_TOKEN
   ```

   Before 2.23.1, or to read the token from a file, use `file:` instead:
   `npm_token: { file: ./npm_token }`. Keep that file mode 0600, out of git,
   and out of the build context with a `.dockerignore` line.

```dockerfile excerpt
FROM oven/bun:1.5.0 AS build
WORKDIR /app
COPY package.json bun.lock* bunfig.toml* ./
# The token of a private registry comes from the BuildKit secret
# npm_token, written to ~/.bunfig.toml for this install alone and removed in
# the same RUN: it is in no layer. Without the secret, the install is anonymous.
RUN --mount=type=secret,id=npm_token \
    if [ -s /run/secrets/npm_token ]; then \
      printf '[install.scopes]\n"@softistx" = { token = "%s", url = "https://registry.npmjs.org/" }\n' "$(cat /run/secrets/npm_token)" > "$HOME/.bunfig.toml"; \
    fi; \
    bun install --frozen-lockfile; status=$?; rm -f "$HOME/.bunfig.toml"; exit $status
COPY . .
RUN bun run build

FROM oven/bun:1.5.0-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist ./dist
USER bun
EXPOSE 3000
CMD ["bun", "--no-install", "dist/server.js"]
```

The `package.json` script it builds with:

```json
{
  "scripts": {
    "build": "bun build src/server.ts --target=bun --outdir=dist --minify --sourcemap=linked",
    "start": "NODE_ENV=production bun dist/server.js"
  }
}
```

Copying `package.json` and the lockfile before the sources keeps the
`bun install` layer cached until a dependency changes. The secret mount does
not invalidate that cache: its content is not part of the layer key. A
`.dockerignore` keeps what must not reach the build context:

```text
node_modules
dist
.env
.env.local
README.md
**/*.spec.ts
```

`bun.lock` is committed: `--frozen-lockfile` fails the build when it does
not match `package.json`, which is the point.

## What the bundle needs beside it

The bundle holds the JavaScript and what it imports, and an import of a file
is bundled with it. A file the code **reads at run time** is not:
`Bun.file('openapi.yaml')`, `apiDocs({ spec: 'openapi.yaml' })` with a path,
a template read from disk. In the image there is nothing beside `dist/`, so
import it instead, and Bun bundles it:

```ts no-check
import spec from '../openapi.yaml'; // an object: apiDocs({ spec })
import typeDefs from '../schema.graphql' with { type: 'text' }; // a string, for graxia's createSchema
```

A dependency that cannot be bundled, a native addon, is named
`--external <name>` in the build, and installed beside `dist/` in the final
stage.

## Production, as it was tested

The development helpers are on only under `NODE_ENV=development`, which
the `dev` script sets and the image never does: in production `listen`
prints the URL alone, no route table; a 404 carries no hint; a 500 carries
no stack and no error page; `@softistx/alxia-graphql`'s GraphiQL is off. They fail
closed, so an image that forgot `NODE_ENV` shows none of them either.
`NODE_ENV=production` is still worth setting, for what else you keyed on
it: `apiDocs({ enabled: … })` in the recipes. Read it with `Bun.env` at
runtime, never `process.env.NODE_ENV`, which `bun build` inlines.

The configuration comes from the environment, read once at startup by
[`defineEnv`](../../packages/env/docs/define-env.md): a missing or malformed
variable stops the process **before it listens**, naming every issue, and a
secret prints as `***`. So a wrong deployment fails its first probe loudly
instead of failing on a request. Give the secrets at run time, never in the
image or an `ENV` line:

```sh
docker build -t my-app .
docker run --rm -p 3000:3000 -e API_KEY=… -e DATABASE_URL=… my-app
```

## Check it as CI does

Build the image, run it, answer it, and stop it. The stop must be
immediate, not after the ten seconds Docker waits before it kills:

```sh
docker build -t my-app .
docker run -d --name my-app -p 3000:3000 my-app
curl --fail --retry 10 --retry-connrefused localhost:3000/health
time docker stop my-app   # well under 10 s: the app handled SIGTERM
docker rm my-app
```

`bun run verify:templates`, in the alxia repository, does this for each
template: written, installed, type-checked, tested, built, its production
server answered, then its Dockerfile built and the image answered.

## The other templates

The same shape, a different output:

| Template | Build output | `CMD` |
| --- | --- | --- |
| `minimal` | `dist/index.js` | `bun --no-install dist/index.js` |
| `api`, `graphql` | `dist/server.js` | `bun --no-install dist/server.js` |
| `react-router` | `build/` (`build/client`, `build/server/index.js`) | `bun --no-install build/server/index.js` |

The React Router build is done by Vite; alxia's plugin bundles every
dependency into `build/server/index.js`, so the final stage copies `build/`
alone and the server listens on `PORT` and `HOST`
([`@softistx/alxia-react-router`](../../packages/react-router)).

## On a platform

The container needs the probes of [health and shutdown](health-and-shutdown.md):
`/health` for liveness, `/ready` for readiness, and a termination grace
period longer than `shutdownTimeout`. Behind a proxy or a load balancer,
give the app an `ip` option that reads the client from the header the proxy
appends to (`alxia({ ip: forwardedIp({ trusted: 1 }) })` for one proxy, `2`
for two, or the proxies' CIDR ranges), so a rate limit counts clients, not
the proxy. Never read the first entry of `X-Forwarded-For`: the client writes
it, and a rate limit keyed by it is bypassed with a header
([Serving](../../packages/core/docs/guide/serving.md#the-clients-address-ip)).

When the proxy terminates TLS and the app builds absolute URLs, redirects
to another origin or decides a cookie's `Secure`, declare the proxies once
with `proxy` instead: `ctx.ip` reads the same, and `originalUrl(ctx)` is the
`https://` URL the client asked for, from the proxies' addresses alone. With
`untrusted: 'refuse'`, forwarding headers from any other connection are
answered 403, while the platform's probes, which send none, still reach
`/health` and `/ready`. Have the outermost proxy overwrite
`X-Forwarded-Proto` and `X-Forwarded-Host` with what it saw
([Behind a proxy](../../packages/core/docs/guide/serving.md#behind-a-proxy-proxy)):

```ts no-check
import { alxia, trustProxy } from '@softistx/alxia';

const app = alxia({ proxy: trustProxy({ trusted: ['10.0.0.0/8'], untrusted: 'refuse' }) });
```

Where the proxies' addresses are not stable (a platform that moves them),
have the proxy prove itself with a secret header instead of an address
([Trusting a proxy by secret](../../packages/core/docs/guide/serving.md#trusting-a-proxy-by-secret)).

When nothing but the proxies may reach the app, refuse every other
connection, headers or not, with `untrusted: 'refuse-all'`, and let the
platform's probes through with `allow`: a load balancer's own check comes
from an address `trusted` names and passes, an orchestrator's comes from
the node, so allow the nodes' range or the probes' exact paths
([Only the proxies](../../packages/core/docs/guide/serving.md#only-the-proxies-refuse-all)):

```ts no-check
import { alxia, trustProxy } from '@softistx/alxia';

const app = alxia({
	proxy: trustProxy({
		trusted: ['10.0.0.0/8'],
		untrusted: 'refuse-all',
		allow: (request) => ['/health', '/ready'].includes(new URL(request.url).pathname),
	}),
});
```

The `api` and `graphql` templates already do the first, behind one opt-in
variable: set `TRUSTED_PROXIES` to the load balancer's ranges, and the base
declares `trustProxy({ trusted, untrusted: 'refuse' })`; unset, nothing
changes, and the Docker and orchestrator probes keep working either way
([Behind a proxy](../../packages/create/docs/guide.md#behind-a-proxy)).

Either way, `ctx.ip` is the client's address in one canonical text, IPv6
compressed and an IPv4-mapped address as IPv4, so a rate limit counts one
client once however the socket or the proxy wrote it
([One text per address](../../packages/core/docs/guide/serving.md#one-text-per-address)).
On the open Internet, one IPv6 subscriber usually holds a whole /64:
`rateLimit({ ipv6Prefix: 64 })` counts it once
([`ipv6Prefix`](../../packages/rate-limit/docs/guide.md#ipv6prefix)).

Use [a shared store](caching-and-rate-limiting.md) when there are several
replicas.

## Reference

- [Serving](../../packages/core/docs/guide/serving.md): port, TLS, behind a proxy
- [Development](../../packages/core/docs/guide/development.md): what `NODE_ENV` switches
- [`@softistx/alxia-create`'s guide](../../packages/create/docs/guide.md) and its
  [troubleshooting](../../packages/create/docs/troubleshooting.md)
- [`@softistx/alxia-env`](../../packages/env): the environment, checked
