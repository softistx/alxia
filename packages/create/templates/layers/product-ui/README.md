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
  `AUTH_MOCK_USER` account in. Refused unless `NODE_ENV` is development or test.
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

## Installable app (PWA)

The app is installable and works offline for its own files only: the worker
(`app/service-worker.ts`, built by alxia with the `shell` precache) caches the
built static files, never an API answer or a page. Offline, a navigation shows
`public/offline.html`. The manifest is served at `/manifest.webmanifest`
(`app/manifest.server.ts`), in the visitor's language, with the lavande colours.

- **Replace the icons.** `public/pwa-64x64.png`, `pwa-192x192.png`,
  `pwa-512x512.png` and `maskable-icon-512x512.png` are placeholders. Generate
  yours from one logo with `@vite-pwa/assets-generator` (the `minimal-2023`
  preset gives these four names) and keep the file names.
- The worker is registered in production builds only (`app/root.tsx`). A new
  version waits for the visitor: a floating notice (`UpdateSnackbar`) offers
  "Reload" or "Later" and never moves the layout.
- The Content-Security-Policy already allows the worker and the manifest
  (`worker-src 'self'`, `manifest-src 'self'`).

## Feedback widget

Off unless both `FEEDBACK_WIDGET_SRC` (the widget's loader script, https) and
`FEEDBACK_WIDGET_KEY` (its project key) are set. When on:

- the script loads in the signed-in shell only, never on a public or an auth
  page; the shell's loader hands the configuration to a signed-in session and
  null otherwise;
- the script tag carries the page's CSP nonce, and the script's origin (taken
  from the URL) joins `script-src` and `connect-src`, nothing else;
- signing out is a document request, so the next page starts without it. A link
  from the shell to a public page should use `reloadDocument` so the widget does
  not outlive the session;
- it floats over the content: the page reserves no space for it.

Only one variable set is a start-up warning, and the widget stays off.
