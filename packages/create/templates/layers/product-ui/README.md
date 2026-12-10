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
- **Pages**: `/` is the public landing page (a signed-in visitor is sent to
  `/home`); `/terms` and `/privacy` hold placeholder text you must replace;
  `/home` is the signed-in home. `/sign-in` is an auth page with the minimal
  frame (logo, card, one legal line, language picker) and a split illustrated
  side from 768 px. Clavix is the only method, so `/sign-in` redirects to it and
  only shows for a signed-out notice, a refusal with its reference, or an
  expired session. The logic is in `app/session.server.ts`.
- **Shell and settings**: `/home` and `/settings` sit in `routes/shell.tsx`
  (`ActivityLayout`, Home and a Settings gear, an account menu with the relayed
  picture and a POST Sign out). `/settings` is `SettingsLayout`: General
  (language in a server-set `lang` cookie, Clavix identity), Appearance (`ThemePicker`)
  and Integrations (the API address from the loader; put an MCP command there
  when the product has one).
- **Icons and theme**: `bun run icons` copies Font Awesome Free's sheets to
  `public/assets/icons/sprites/` (before `dev` and `build`; git-ignored). The
  root gives `lavande` in the system's light or dark through material's boot
  script, which carries the CSP nonce.
