# Layering

## Layering

```
core ◄── openapi, graphql, cors, secure-headers, compress, rate-limit, jwt, logger,
         telemetry, janus, context-storage, cache, language, proxy, di
         i18n ◄── language
         openapi (dev: secure-headers, for the apiDocs spec)
         janus   (dev: i18n, language, @softistx/i18n for its specs)
         proxy   (dev: jwt, rate-limit for its specs)
         jwt ◄── clavix
         janus-webhooks ◄── clavix (webhooks, optional peer; dev for its specs)
         media   (peer: @softistx/s3; @softistx/image, optional, for /image; dev: its testing subpath, SeaweedFS, for the specs)
         redis ◄── rate-limit, cache (optional peers: the stores' contracts)
         graphql        (peers: @softistx/graxia, @softistx/graxia-graphiql, graphql;
                         dev: logger, telemetry, @softistx/telemetry for its specs)
         react-router   (peers: react-router; dev: secure-headers, for the headers spec of server.spec.ts; proxy, optional, for /mcp; @softistx/graphql-client, optional, for /subscription/react (imports react and @softistx/graphql-client/react alone; its rules are `backoff`, `classify`, `versions`, `scheduler` and `reconnect`, apart from React and spec'd with a fake clock); vite, optional, for /vite; @softistx/material, optional, for /clavix/react; jose, optional, for /oidc (imports react-router and jose alone, plus /session's cookie and `safeNext` files and /errors' `page-path` file; boundary.spec.ts) and /clavix (imports react-router, jose and /oidc's, /session's and /errors' `page-path` files alone, no @softistx/alxia-clavix; clavix/boundary.spec.ts); react, react-dom and isbot, optional, for /pwa/react, /session/react, /lists, /oauth/react, /link, /fetcher, /document and /entry; workbox-* (six), optional, for /pwa/worker; /pwa imports nothing, /session/react, /lists and /link only react and react-router, /fetcher only react and react-router (boundary.spec.ts), /document only react, /entry react, react-dom, react-router and, without an `isBot` option, isbot, /errors only react-router and react (react-router requires react as a peer and loads it itself; `useJsonFetcher`'s `post` reuses /fetcher's `use-fetcher-promise` and `use-fetcher-answer` files alone; boundary.spec.ts), /api-keys only react-router (and react for types), /session only react-router and /errors' files, /session/model nothing, /subscription, /media and /media/client nothing (their same-site rule is `/errors/cross-site.ts`, and the headers they build and the token guard `/errors/upstream-headers.ts`, which import nothing), /pwa/server and /twa only core, /pwa/build only Node's built-ins; dev: openapi, compress, intl-messageformat, zod, graphql, @softistx/graphql-client, @softistx/janus for its specs)
zod             (peer: zod; dev: core for its specs)
env             (standalone; dev: core for its Register spec)
records         (standalone; no peer, no dependency)
modules         (standalone; no peer, no dependency)
tenancy         (peers: @softistx/alxia-modules, @softistx/mongo, mongodb; dev: zod, mongodb-memory-server-core for its specs)
events          (peers: @softistx/alxia-modules, @softistx/alxia-tenancy, @softistx/mongo, @softistx/redis, mongodb, zod; dev: mongodb-memory-server-core for its specs)
operators       (peers: zod; optional: @softistx/mongo and mongodb, or @softistx/sql; dev: mongodb-memory-server-core and a PostgreSQL for its specs)
access          (peer: @softistx/alxia-modules)
create          (no peer; dev: core, env, graphql, openapi, react-router: the versions its projects install;
                 @softistx/openapi-codegen and @graphql-codegen/*, the versions the api and graphql templates pin;
                 @nxgt/httpyz and @nxgt/openapi-httpyz, the api template's test client)
```

A package that uses a sibling declares it by `workspace:^`, as a peer and a
devDependency, and imports it by its published name, which resolves through
`node_modules` to the sibling's `dist/`. **There are no cycles.**
