# @my-product/ui

The product's web UI: [React Router](https://reactrouter.com) in framework
mode, rendered by
[`@softistx/alxia-react-router`](https://github.com/softistx/alxia) as a back
end for the front end in front of the API. The browser never calls the API:
the server does, with the user's DPoP-bound Clavix token.

```sh
cp .env.example .env
bun dev                    # http://localhost:5173
bun run generate           # app/generated/, from schema.graphql and the documents
```

- **GraphQL**: documents are `SCREAMING_SNAKE_CASE` constants in
  `app/graphql/documents.ts`; `app/graphql.server.ts` sends them with
  `clavix.sendOf`.
- **Schema**: `schema.graphql` is a committed copy of the API's.
  `bun run schema:check` fails while they differ, `bun run schema:sync` copies
  and regenerates.
- **Security headers**: a Content-Security-Policy with a nonce per request
  (`app/server.ts`, `app/entry.server.tsx`).
- **Words**: English and French in `app/i18n/resources.ts`; paths are always
  English (`app/routes.ts`).
- **Styles**: [`@softistx/material`](https://www.npmjs.com/package/@softistx/material)
  and its tokens; no palette class (`bg-blue-600`), colours come from tokens.
- **Without Clavix**: `AUTH_MOCK=1` here and in the API signs the
  `AUTH_MOCK_USER` account in. Refused with `NODE_ENV=production`.
