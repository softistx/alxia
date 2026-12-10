# @my-product/api

The product's GraphQL API, on [alxia](https://github.com/softistx/alxia) and
[graxia](https://github.com/softistx/graxia). Clavix is its identity provider:
it verifies DPoP-bound access tokens, and `viewer` is the account that signed
in.

```sh
cp .env.example .env
bun dev                    # http://localhost:3000/graphql, GraphiQL in a browser
bun run generate           # src/generated/resolvers.ts, from schema.graphql
```

`schema.graphql` is the contract. The UI keeps a committed copy
(`apps/ui/schema.graphql`) it generates its documents from: after a change,
`bun run --cwd ../ui schema:sync`, and the root `bun run schema:check` fails
while the two differ.

`AUTH_MOCK=1` (development only) reads the signed-in user from the
`x-mock-user` header. The API refuses to start with it and
`NODE_ENV=production`. See [`src/auth/mock.ts`](src/auth/mock.ts).
