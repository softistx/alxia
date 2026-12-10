# my-product

One repository for the product: the GraphQL API (`apps/api`) and the web UI
(`apps/ui`), both on [alxia](https://github.com/softistx/alxia), and
Clavix as the identity provider. One lockfile,
one Biome, one compose file and one Dockerfile.

```
apps/api         @my-product/api   GraphQL API: verifies DPoP-bound Clavix tokens
apps/ui          @my-product/ui    React Router back end for the front end
packages/        code both share, private (see packages/README.md)
compose.yaml     api, ui and redis, with resource limits
Dockerfile       two targets: api and ui
```

## Getting started

```sh
bun install
cp apps/api/.env.example apps/api/.env
cp apps/ui/.env.example apps/ui/.env
bun dev                    # api on :3000, ui on :5173
```

With no Clavix tenant yet, set `AUTH_MOCK=1` in both `.env` files: the UI
signs `AUTH_MOCK_USER` in and the API takes it for the account. It is a
development seam, and both servers refuse to start with it unless
`NODE_ENV` is `development` or `test`.

## The checks

```sh
bun run verify             # Biome, schema copy, typecheck, tests, build
bun run schema:check       # apps/ui/schema.graphql equals apps/api/schema.graphql
bun run --cwd apps/ui schema:sync   # after a change to the API's schema
```

## Docker

```sh
docker build --target api -t my-product:api .
docker build --target ui -t my-product:ui .
docker compose up -d       # api, ui and redis; no port is published
```

The images need the Clavix settings at run time (`.env.example` lists them);
the two secrets are files under `secrets/`, mounted by compose. `AUTH_MOCK` is
refused in an image, which runs with `NODE_ENV=production`.

A private registry's token is given to the build as the `npm_token` secret,
never as an argument.

See [AGENTS.md](AGENTS.md) for what is left to do.
