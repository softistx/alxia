# my-product

One product, one repository: `apps/api` (GraphQL, Clavix resource server) and
`apps/ui` (React Router BFF, Clavix client). Read the README first.

## Layout

- The two apps share code by `workspace:^` packages under `packages/`, never
  published (`workspace:*` never). A schema change is one pull request.
- `apps/ui/schema.graphql` is a committed copy of `apps/api/schema.graphql`;
  `bun run schema:check` is part of `verify`.
- Each app has its own `tsconfig.json`: there is no `tsconfig.base.json` yet.
  Add one when a third workspace needs it.
- Dockerfile at the root, build context the repository root, two targets.
  `RUN bun run build` runs both apps' builds; never `--cwd` in a `RUN`.
- `.dockerignore` keeps every `.env*` (but `.env.example`) and `secrets/` out
  of the build context. Keep it that way.

## Left to do

Each item is a slice of the product template, not yet in this skeleton:

1. The landing page's text and the `/terms` and `/privacy` pages are
   placeholders: write the product's own.
2. Add each feature's navigation item to the shell and its sections to
   `/settings` (Integrations holds the API address; add MCP there when the
   product has it).
3. The feedback widget and the mailer are wired and off by default: set
   `FEEDBACK_WIDGET_SRC` and `FEEDBACK_WIDGET_KEY` (UI) to turn the widget on,
   and `BUMAIL_KEY_FILE` or `MAIL_URL` (API) to send mail. No resolver sends a
   mail yet: use `sendInBackground(ctx.mail, message)` from
   `apps/api/src/mail/mailer.ts`.
4. The PWA icons (`apps/ui/public/pwa-*.png`, `maskable-icon-512x512.png`) are
   placeholders: replace them with the product's mark.
5. The product is multi tenant (`--tenancy multi`): the tenant is an
   organisation, see "Tenancy" below.
6. `AUTH_MOCK=1` exists for development only, with `NODE_ENV=development` or
   `test`. Nothing else skips Clavix.

## Tenancy

The tenant is an organisation, addressed by its id, never a slug.

- API: every tenant operation takes `organisationId` and calls
  `requireMember` first (`src/organisations/organisations.ts`); a viewer who
  is not a member, and an organisation that does not exist, get the same
  `ORGANISATION_NOT_FOUND`, so no id can be probed. Data is read and written
  through `scoped(db, organisationId)` (`src/organisations/scoped.ts`), never
  `db.notes` directly (a spec scans for it). Add a tenant collection to
  `scoped()`, with its guard and a cross-tenant spec.
- The store is in memory, as the single-tenant one is: replace it with the
  product's database behind the same `scoped()` calls.
- UI: routes live under `/organisations/:organisationId/*`; `/organisations`
  (the picker) and `/organisations/new` come before the shell, and `/home` is
  a redirect to the viewer's only organisation, else to the picker. The
  sidebar head and the phone drawer show the current organisation as the
  switcher, not the app's logo; "Organisations" in the menu leads back to
  the picker. `/settings` needs no organisation.
- The viewer's role in an organisation (`owner`, `member`) is data for the
  product's own rules: add what each role may do in `requireMember`'s callers.
