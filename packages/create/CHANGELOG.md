# @softistx/alxia-create

> Released as `@alxia/create` up to 0.8.5; `@softistx/alxia-create` from 0.9.0.

## 0.11.9

### Patch Changes

- [#1242](https://github.com/softistx/alxia/pull/1242) [`c0c43b4`](https://github.com/softistx/alxia/commit/c0c43b4f64d963707e6d8771d91616b9f658ceb4) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Templates pin the `oven/bun` images to 1.5.0, never the floating `1` tag, and leave no promise unawaited.

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.

## 0.11.8

### Patch Changes

- [#1236](https://github.com/softistx/alxia/pull/1236) [`b69c53d`](https://github.com/softistx/alxia/commit/b69c53d0ccf8d3f95f7a52dc30fcd4a5f5199189) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install the newest `@softistx/alxia-react-router`.

## 0.11.7

### Patch Changes

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `product` template writes a root `bunfig.toml` with `[run] bun = true`, as the other templates do, so its scripts run on Bun even where node is installed.

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects accept `@softistx/redis` 0.25, and the Clavix API layer starts on it.

## 0.11.6

### Patch Changes

- [#1210](https://github.com/softistx/alxia/pull/1210) [`2926246`](https://github.com/softistx/alxia/commit/29262462b657278e1fcf87baefe2999469e151c7) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install newer versions: `@biomejs/biome` 2.6.12, `vite` `^8.4.6`, `isbot` `^5.2.7`, `@softistx/graxia-graphiql` `^0.5.3` and `@softistx/redis` `^0.24.4`.

## 0.11.5

### Patch Changes

- [#1167](https://github.com/softistx/alxia/pull/1167) [`86bc54d`](https://github.com/softistx/alxia/commit/86bc54d86eeb3eeae2d26583e2ce31821506523b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - An issuer that cannot answer no longer ends the session. `OidcError.transient` is `true` for a network error, an aborted call, 408, 429, a 5xx, a 404 that is not an OAuth error or an unreadable success. Once the access token has ended, `requireOidcUser`, `sendOf`, `viewer`, `relay.tokenOf` and `relay.liveTokenOf` then throw that error and keep the cookie, the media, account picture and subscription relays answer 503, and `landing` shows the `down` notice. `proxyMediaRead` now answers 503 in an outage, public images included. A refresh reads the keys before it spends the refresh token, and a `jwks_uri` that answers 200 with no key set counts as an outage. If the issuer rotated the refresh token and the new tokens cannot be kept (the id token does not verify, or the cookie is too large), the session ends. A refusal such as `invalid_grant` behaves as before. `refresh` takes `onFailure`, and `clavixRoutes` takes `refreshFlightMs`. The `clavix-bff` and `product-ui` templates answer 503 in an outage.
  
  To adapt: where `requireOidcUser`, `sendOf`, `viewer`, `relay.tokenOf` or `relay.liveTokenOf` is called, answer 503 on an outage (`oidcUser` and `userOf` answer `null`):
  
  ```ts
  import { OidcError } from '@softistx/alxia-react-router/oidc';
  import { data } from 'react-router';
  
  try {
  	return await clavix.viewer(request, viewerOf);
  } catch (error) {
  	if (error instanceof OidcError && error.transient) throw data(null, { status: 503 });
  	throw error;
  }
  ```

## 0.11.4

### Patch Changes

- New projects start from `@softistx/alxia-react-router` 0.99.

## 0.11.3

### Patch Changes

- New projects start from `@softistx/alxia-react-router` 0.98.

## 0.11.2

### Patch Changes

- [#1165](https://github.com/softistx/alxia/pull/1165) [`0657452`](https://github.com/softistx/alxia/commit/06574525423a3ed81d0f14fa15c7dfdd0549121b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@softistx/material` 5 as a peer, beside 3.357 and 4. Material 5 only removes `StatStrip`, which alxia never used, so nothing has to change in an app.

## 0.11.1

### Patch Changes

- [#1144](https://github.com/softistx/alxia/pull/1144) [`ae418e5`](https://github.com/softistx/alxia/commit/ae418e58020cf13769f2025316f966a5b0896d34) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peer ranges widen to the newest releases: `@softistx/janus-webhooks` 0.19 (clavix), `@softistx/image` 0.7 (media) and `@softistx/material` 4 (react-router's `/clavix/react`, optional), each next to the versions already accepted. `@softistx/alxia-create`'s templates move to Biome 2.6, `@softistx/graxia` 0.20, `@softistx/graxia-graphiql` 0.5 and `@softistx/openapi-codegen` 0.13.1, and its `PEER_RANGES` takes the material range.

## 0.11.0

### Minor Changes

- [#1126](https://github.com/softistx/alxia/pull/1126) [`2f9c575`](https://github.com/softistx/alxia/commit/2f9c575f9122a300ae1fa34b63f3d86d887ba79e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `--auth clavix` for the `react-router` template: users sign in with Clavix (PAR, DPoP and PKCE) from a sealed session cookie, "Sign in" goes straight to Clavix, sign-out returns to `/sign-in`, account pictures are relayed from the app's own origin, and its specs run against a fake issuer. The app fails closed when its environment is incomplete. The default output is unchanged.

- [#1126](https://github.com/softistx/alxia/pull/1126) [`2f9c575`](https://github.com/softistx/alxia/commit/2f9c575f9122a300ae1fa34b63f3d86d887ba79e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `--auth clavix` for the `graphql` template: the API verifies Clavix's DPoP-bound access tokens (`resource.viewer`), refuses replayed proofs and missing scopes, serves account pictures when the machine variables are set, and its specs sign tokens against a local JWKS. The default output is unchanged.

- [#1126](https://github.com/softistx/alxia/pull/1126) [`2f9c575`](https://github.com/softistx/alxia/commit/2f9c575f9122a300ae1fa34b63f3d86d887ba79e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `--tenancy multi` for the `product` template (a flag, and a question when the template is asked too): the tenant is an organisation. The API takes an `organisationId` on every note operation, guards it first (a non-member and a missing organisation get the same refusal) and reads data through a `scoped()` helper, with specs for cross-tenant reads and writes by id. The UI addresses the tenant by id under `/organisations/:organisationId`, with a picker at `/organisations` and a creation form at `/organisations/new`, and the sidebar and phone drawer show the organisation switcher in place of the app's logo. The `single` output is unchanged.

- [#1126](https://github.com/softistx/alxia/pull/1126) [`2f9c575`](https://github.com/softistx/alxia/commit/2f9c575f9122a300ae1fa34b63f3d86d887ba79e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `product` template gets its public and sign-in pages: a landing page at `/` in a public frame (header with the logo and Sign in, a hero, three benefits, a footer; a signed-in visitor is sent to `/home`), placeholder `/terms` and `/privacy` pages, and a `/sign-in` page with the minimal auth frame and a split illustrated side from 768 px. Clavix is the only sign-in method: `/sign-in` redirects straight to it and only shows for a signed-out notice, a refusal with its reference or an expired session. The signed-in home moves to `/home`.
  
  The root also wires what a generated product needs to draw: the Font Awesome Free icon sheets (copied by `bun run icons` before `dev` and `build`, served from the app's own origin) and material's theme provider with its nonce boot script, so the product wears `lavande` and follows the system's light or dark mode.

- [#1126](https://github.com/softistx/alxia/pull/1126) [`2f9c575`](https://github.com/softistx/alxia/commit/2f9c575f9122a300ae1fa34b63f3d86d887ba79e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `product` template is an installable app, with an optional feedback widget and a mailer. The UI gets alxia's service worker (the `shell` precache, static files only), a manifest in the visitor's language with the lavande colours, placeholder PNG icons to replace, an offline page and a floating `UpdateSnackbar` for new versions. The feedback widget is off unless `FEEDBACK_WIDGET_SRC` and `FEEDBACK_WIDGET_KEY` are both set: it loads in the signed-in shell only, its script carries the CSP nonce, and its origin joins `script-src` and `connect-src` only then. The API gets a `Mailer` port: bumail's Mail API when `BUMAIL_KEY_FILE` is set, else SMTP when `MAIL_URL` is set, else a console mailer in development, else a disabled mailer that refuses every send.

- [#1126](https://github.com/softistx/alxia/pull/1126) [`2f9c575`](https://github.com/softistx/alxia/commit/2f9c575f9122a300ae1fa34b63f3d86d887ba79e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `product` template gets its signed-in shell and settings: `ActivityLayout` with the sidebar surface header, a Home entry and a Settings gear, an account menu with the relayed picture and a POST Sign out, and `/settings` (General with the language and the Clavix identity, Appearance with the theme picker and a labelled mode, Integrations with the API address). The language is kept in a `lang` cookie, and the layer pins `@softistx/material` at `^3.408.0`.

- [#1126](https://github.com/softistx/alxia/pull/1126) [`2f9c575`](https://github.com/softistx/alxia/commit/2f9c575f9122a300ae1fa34b63f3d86d887ba79e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A template is now an ordered list of source directories (base, layers, host wiring); a later source replaces an earlier file only when its `overrides.json` declares it, and any other collision is an error. Every `package.json` a template stores is resolved and bumped, not only the root one. `@softistx/alxia-clavix`, `@softistx/alxia-redis` and `@softistx/alxia-tenancy` join the packages written at this release's ranges, and `@softistx/material` and `jose` join the peer ranges. The four templates write the same files as before.

- [#1126](https://github.com/softistx/alxia/pull/1126) [`2f9c575`](https://github.com/softistx/alxia/commit/2f9c575f9122a300ae1fa34b63f3d86d887ba79e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add the `product` template: one repository holding a Clavix-protected GraphQL API (`apps/api`) and its React Router BFF (`apps/ui`), with a typed GraphQL client, nonce CSP, i18n en/fr, a dev-only mock identity (`AUTH_MOCK=1`, accepted only with `NODE_ENV=development` or `test`), one Dockerfile with `api` and `ui` targets and a `compose.yaml`. `--tenancy single` is the default; `multi` makes the tenant an organisation. Nested manifests resolve sibling `workspace:` ranges, and `@softistx/alxia-secure-headers` joins the packages the CLI pins.

## 0.10.2

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.

## 0.10.1

### Patch Changes

- New projects get `@softistx/alxia-react-router` with `useJsonFetcher().post` resolving with the answer.

## 0.10.0

### Minor Changes

- [#979](https://github.com/softistx/alxia/pull/979) [`f29b595`](https://github.com/softistx/alxia/commit/f29b595f0980836ae7eb3996a21fde70f20c6b04) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Admit `@softistx/graxia` `^0.20.0` and `@softistx/graxia-graphiql` `^0.5.0` as peers (now `^0.18.0 || ^0.19.0 || ^0.20.0` and `^0.4.0 || ^0.5.0`; graxia 0.16 and 0.17 are dropped). Nothing in alxia-graphql changes: graxia 0.20 only makes `createRouter` stricter, which it does not use, and graxia-graphiql 0.5 moves to GraphiQL 6, whose page policy carries `worker-src 'self'`. `@softistx/alxia-create`'s pinned peer ranges follow.
  
  Consumers still on `@softistx/graxia` 0.16 or 0.17 bump to 0.18 or later.

## 0.9.5

### Patch Changes

- [#967](https://github.com/softistx/alxia/pull/967) [`92ebf09`](https://github.com/softistx/alxia/commit/92ebf09119f1f27ba956a8412d77352ae614292f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The templates' `Dockerfile`s read an npm token from the BuildKit secret `npm_token` for the install, so private `@softistx` packages install in `docker build --secret id=npm_token,env=NPM_TOKEN`; the token is written for that step alone and is in no layer, and without the secret the install is anonymous.

## 0.9.4

### Patch Changes

- [#964](https://github.com/softistx/alxia/pull/964) [`3b1120c`](https://github.com/softistx/alxia/commit/3b1120c186073263c181b1126faccdd325948503) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Widen the `@softistx/graxia` peer to `^0.16.0 || ^0.17.0 || ^0.18.0`; the `graphql` template and `PEER_RANGES` follow, and new projects get graxia 0.18.

## 0.9.3

### Patch Changes

- [#946](https://github.com/softistx/alxia/pull/946) [`41d3e1b`](https://github.com/softistx/alxia/commit/41d3e1bf6285a5a21cd3259715e558585e9a4cbf) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@softistx/graxia` 0.17: a new `graphql` project declares `@softistx/graxia` `^0.17.0` and `@softistx/graxia-graphiql` `^0.4.1`.

## 0.9.2

### Patch Changes

- [#944](https://github.com/softistx/alxia/pull/944) [`0f005d6`](https://github.com/softistx/alxia/commit/0f005d6c4af6630916a15585efc9fcdfbd11b08e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `graphql` template uses `@softistx/graxia` `^0.16.0` and `@softistx/graxia-graphiql` `^0.4.0`, and the scaffold's peer ranges follow.

## 0.9.1

### Patch Changes

- [#919](https://github.com/softistx/alxia/pull/919) [`2969c72`](https://github.com/softistx/alxia/commit/2969c7250e6d9ac49cd72869d130460f30f4076a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The API template uses @softistx/openapi-codegen 0.13.0, whose generated alxia.ts imports @softistx/alxia.

## 0.9.0

### Minor Changes

- [#917](https://github.com/softistx/alxia/pull/917) [`71c11df`](https://github.com/softistx/alxia/commit/71c11df0a6c92d5d3bfa699fb1ca2b7345d51e89) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The packages move to the `@softistx` scope. Nothing else changes: same code, same API, same versions line.
  
  | Was                      | Is                                |
  | ------------------------ | --------------------------------- |
  | `@alxia/core`            | `@softistx/alxia`                 |
  | `@alxia/access`          | `@softistx/alxia-access`          |
  | `@alxia/cache`           | `@softistx/alxia-cache`           |
  | `@alxia/clavix`          | `@softistx/alxia-clavix`          |
  | `@alxia/compress`        | `@softistx/alxia-compress`        |
  | `@alxia/context-storage` | `@softistx/alxia-context-storage` |
  | `@alxia/cors`            | `@softistx/alxia-cors`            |
  | `@alxia/create`          | `@softistx/alxia-create`          |
  | `@alxia/di`              | `@softistx/alxia-di`              |
  | `@alxia/env`             | `@softistx/alxia-env`             |
  | `@alxia/events`          | `@softistx/alxia-events`          |
  | `@alxia/graphql`         | `@softistx/alxia-graphql`         |
  | `@alxia/i18n`            | `@softistx/alxia-i18n`            |
  | `@alxia/janus`           | `@softistx/alxia-janus`           |
  | `@alxia/jwt`             | `@softistx/alxia-jwt`             |
  | `@alxia/language`        | `@softistx/alxia-language`        |
  | `@alxia/logger`          | `@softistx/alxia-logger`          |
  | `@alxia/media`           | `@softistx/alxia-media`           |
  | `@alxia/modules`         | `@softistx/alxia-modules`         |
  | `@alxia/openapi`         | `@softistx/alxia-openapi`         |
  | `@alxia/proxy`           | `@softistx/alxia-proxy`           |
  | `@alxia/rate-limit`      | `@softistx/alxia-rate-limit`      |
  | `@alxia/react-router`    | `@softistx/alxia-react-router`    |
  | `@alxia/records`         | `@softistx/alxia-records`         |
  | `@alxia/redis`           | `@softistx/alxia-redis`           |
  | `@alxia/secure-headers`  | `@softistx/alxia-secure-headers`  |
  | `@alxia/telemetry`       | `@softistx/alxia-telemetry`       |
  | `@alxia/tenancy`         | `@softistx/alxia-tenancy`         |
  | `@alxia/zod`             | `@softistx/alxia-zod`             |
  
  To migrate, replace the dependencies in `package.json` and the imports in your code (`@alxia/core/testing` becomes `@softistx/alxia/testing`). The one-liner codemod is in `packages/core/docs/guide/migrating-from-alxia-scope.md`. `@softistx/alxia-graphql` now peers on `@softistx/graxia` `^0.15.0` and `@softistx/graxia-graphiql` `^0.3.0` (the renamed `@graxia/core` and `@graxia/graphiql`): move graxia in the same change. New projects from `bunx @softistx/alxia-create` get the new names. The old `@alxia/*` names are deprecated and receive no further releases.

## 0.8.5

### Patch Changes

- [#914](https://github.com/softistx/alxia/pull/914) [`6f511c9`](https://github.com/softistx/alxia/commit/6f511c9dce440cdb779db6a0ade9eaf6646e212c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `graphql` template uses `@graxia/core` `^0.14.0`, and the scaffold's peer ranges and template add `^0.14.0`.

## 0.8.4

### Patch Changes

- [#912](https://github.com/softistx/alxia/pull/912) [`45d27c3`](https://github.com/softistx/alxia/commit/45d27c3cb5734c0ff850c0c525146e0164cd498b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Widen the `@graxia/core` peer to `^0.10.0 || ^0.11.0 || ^0.12.0 || ^0.13.0`; the scaffolded app starts on `@graxia/core` `^0.13.0`.

## 0.8.3

### Patch Changes

- [#906](https://github.com/softistx/alxia/pull/906) [`9c6db5f`](https://github.com/softistx/alxia/commit/9c6db5f1f834add0649303a4599dda1be47bb3dd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Widen the `@graxia/core` peer to `^0.10.0 || ^0.11.0 || ^0.12.0`; the scaffolded app starts on `@graxia/core` `^0.12.0`.

## 0.8.2

### Patch Changes

- [#895](https://github.com/softistx/alxia/pull/895) [`00a724a`](https://github.com/softistx/alxia/commit/00a724a85058d7d633da0bb8bf4ec5ebdf9bad79) Thanks [@SteveGT96](https://github.com/SteveGT96)! - accept @graxia/core 0.11

## 0.8.1

### Patch Changes

- [#893](https://github.com/softistx/alxia/pull/893) [`a8eeb0a`](https://github.com/softistx/alxia/commit/a8eeb0af20702fdd4c411a5a819b63d4087127aa) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `graphql` template depends on `@graxia/core` `^0.10.0` and `@graxia/graphiql` `^0.2.4`.

## 0.8.0

### Minor Changes

- [#888](https://github.com/softistx/alxia/pull/888) [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `graphql` template runs on `@graxia/core` `^0.9.0` and graphql `^17.1.0` in place of GraphQL Yoga, and lists `@graxia/graphiql` `^0.2.3`, the required peer of `@alxia/graphql` that serves the IDE: `createSchema<Context, Resolvers>()({ typeDefs, resolvers })` and `createPubSub` come from `@graxia/core`, and `graphql-yoga` is gone. `PEER_RANGES` moves `graphql` to `^17.1.0`, adds `@graxia/core` and `@graxia/graphiql` and drops `graphql-yoga`, so a new project is written within them.

## 0.7.3

### Patch Changes

- [#844](https://github.com/softistx/alxia/pull/844) [`419aae9`](https://github.com/softistx/alxia/commit/419aae9970d21904e3449bf8c2ff8aeb6c6fc11f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects take the `@alxia/react-router` release with the `useStepUpRunner` outcome changes.

## 0.7.2

### Patch Changes

- [#752](https://github.com/softistx/alxia/pull/752) [`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects start on the new `@alxia/core` and `@alxia/react-router` versions.

## 0.7.1

### Patch Changes

- [#689](https://github.com/softistx/alxia/pull/689) [`72bd16e`](https://github.com/softistx/alxia/commit/72bd16e4638a1c3f155c66337e7176f0d94d5660) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Document trusted proxies behind a Cloudflare Tunnel: list the proxy network, not the `cloudflare` keyword.

## 0.7.0

### Minor Changes

- [#675](https://github.com/softistx/alxia/pull/675) [`b7e0db3`](https://github.com/softistx/alxia/commit/b7e0db3d67390e5929a0b9ed484f2068e376d4d1) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(create): the `api` and `graphql` templates read `TRUSTED_PROXIES` with `@alxia/core`'s `parseTrustedProxies` instead of their own copy: the keyword `cloudflare` is now case-insensitive and an empty entry (`a,,b`) stops the app ([#674](https://github.com/softistx/alxia/issues/674))
  
  A range that trusts every address (`0.0.0.0/0`, `::/0`, `::ffff:0:0/96`) and an entry written with a port now stop the app too, where the old template accepted `0.0.0.0/0`. A blank or unset `TRUSTED_PROXIES` still means no proxy.

## 0.6.0

### Minor Changes

- [#662](https://github.com/softistx/alxia/pull/662) [`426692d`](https://github.com/softistx/alxia/commit/426692dc4f4bba4360aed8ae8dbad62bbd043ae0) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(create): the `api` and `graphql` templates accept the keyword `cloudflare` in `TRUSTED_PROXIES` (`cloudflare,172.16.0.0/12`), expanded to `@alxia/core`'s `cloudflareRanges` ([#661](https://github.com/softistx/alxia/issues/661))

## 0.5.14

### Patch Changes

- [#512](https://github.com/softistx/alxia/pull/512) [`a8eafa2`](https://github.com/softistx/alxia/commit/a8eafa246e3d6d0838d078b93ddb5d76d75561e5) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects get the `@alxia/react-router` release that adds `apiErrors.formRefusal` and `useFormRefusal`.

## 0.5.13

### Patch Changes

- [#450](https://github.com/softistx/alxia/pull/450) [`1718958`](https://github.com/softistx/alxia/commit/1718958a0326dbd6dc0b43fa011cff6f2c9c2cd8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `graphql-yoga` 6 as a peer: the range is now `^5.16.0 || ^6.0.0`, and `@alxia/create` writes the same range. No change in the package's source. Both majors are verified in CI: the required job runs the specs on Yoga 6, the "Floor peers" job on Yoga 5.16 with the 3.x `@graphql-yoga/plugin-*`.
  
  Yoga 6 changes its `logging` option: a custom logger must be a `@graphql-hive/logger` `Logger`, no longer a bare `{ debug, info, warn, error }` object (`log.child is not a function`). See the troubleshooting page.

## 0.5.12

### Patch Changes

- [#400](https://github.com/softistx/alxia/pull/400) [`8f6f17e`](https://github.com/softistx/alxia/commit/8f6f17e1722c99a7a348b74f4b0201bd859e9263) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `api` template's `@nxgt/httpyz` devDependency moves to `^0.5.0` (additive: `onOpen`) and its `@nxgt/openapi-httpyz` devDependency to `^0.3.3` (whose peer is `@nxgt/httpyz` `^0.5.0`). Nothing to adapt.

## 0.5.11

### Patch Changes

- [#366](https://github.com/softistx/alxia/pull/366) [`a45c5e1`](https://github.com/softistx/alxia/commit/a45c5e12c4c0eecd6086a2d462871c38e8403b7e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The generated projects start on `@types/bun` ^1.4.4 (Bun 1.4.4).

## 0.5.10

### Patch Changes

- [#342](https://github.com/softistx/alxia/pull/342) [`e783385`](https://github.com/softistx/alxia/commit/e783385584415a8bce54e8ec5dffd0615ae5a177) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install `@alxia/core` 0.16.0, which refuses a declared oversize body where `bodyLimit()` stands. No template changes.

## 0.5.9

### Patch Changes

- [#335](https://github.com/softistx/alxia/pull/335) [`24e9592`](https://github.com/softistx/alxia/commit/24e959270beac0f9ee994ee135450705f99c0b27) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New `react-router` projects install the `@alxia/react-router` release that adds `/session` and `/session/model`, the session of a BFF. No template changes.

## 0.5.8

### Patch Changes

- [#316](https://github.com/softistx/alxia/pull/316) [`db1c1af`](https://github.com/softistx/alxia/commit/db1c1af4f117df1d5b803bc008d62842989bf837) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New `graphql` projects install `@alxia/graphql` 0.9, whose defaults are breaking: a document may hold at most 15 000 tokens (`maxTokens`), and a `POST` body at most 1 MiB (`bodyLimit`).

- [#321](https://github.com/softistx/alxia/pull/321) [`f4486bb`](https://github.com/softistx/alxia/commit/f4486bb832b4399f0f3aeeaddbd61086605dfe82) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The React Router template's root passes the nonce to `<Links>`, so its critical CSS hydrates without a nonce mismatch in dev.

## 0.5.7

### Patch Changes

- [#309](https://github.com/softistx/alxia/pull/309) [`4035ae5`](https://github.com/softistx/alxia/commit/4035ae5b9edb11993f0905ad58a66cb0b26bb08c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install `@alxia/react-router` 0.12.

## 0.5.6

### Patch Changes

- [#292](https://github.com/softistx/alxia/pull/292) [`3acb56b`](https://github.com/softistx/alxia/commit/3acb56b7020f1f9782f68e9afa1fd4991f942553) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New `react-router` projects get `@alxia/react-router` 0.11, which adds `@alxia/react-router/errors`.

## 0.5.5

### Patch Changes

- [#289](https://github.com/softistx/alxia/pull/289) [`e22d5a6`](https://github.com/softistx/alxia/commit/e22d5a6ca8736866d0638ef277264d006050763e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install `@alxia/react-router` 0.10, which adds the service worker (`/pwa/worker`) and its build (`/pwa/build`, and `alxia()` building `app/service-worker.ts`).

## 0.5.4

### Patch Changes

- [#276](https://github.com/softistx/alxia/pull/276) [`4baf289`](https://github.com/softistx/alxia/commit/4baf2899614fc4b08e29b13a4227ad4c62fb29a7) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install `@alxia/react-router` 0.9, which adds `@alxia/react-router/pwa` (see the `@alxia/react-router` release); the version is read from this package's own `package.json`, so nothing in the templates changes. The guide's links to `@alxia/react-router`'s docs follow its split into `docs/guide/`.

## 0.5.3

### Patch Changes

- [#247](https://github.com/softistx/alxia/pull/247) [`c9366a5`](https://github.com/softistx/alxia/commit/c9366a51436202be39b8cb4cb5dfaae4da252240) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `api` template moves to `@nxgt/openapi-codegen` 0.11.0 (still pinned exactly), `@nxgt/httpyz` ^0.4.1 and `@nxgt/openapi-httpyz` ^0.3.2. The regenerated `src/generated/operations.ts` gains one optional field on `OperationSpec`, `queryMethod?: true`; no operation, type or schema changed.

## 0.5.2

### Patch Changes

- [#242](https://github.com/softistx/alxia/pull/242) [`75dd048`](https://github.com/softistx/alxia/commit/75dd048dd419c7b593689b69567f9ab4a0590768) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `react-router` template starts on React 19.3.1 and React Router 8.5.0, and its `app/root.tsx` wraps `<Outlet />` in React's `<ViewTransition>`, as React Router 8.5 recommends in place of its own view transition options, now deprecated: a navigation between two pages animates with no further code.

- [#244](https://github.com/softistx/alxia/pull/244) [`b45f897`](https://github.com/softistx/alxia/commit/b45f8977c53c1a85da31dbac7a939217c79c9502) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `react-router` template's `<ViewTransition>` animates a navigation to another pathname only: its `update` is `"none"` otherwise, so a fetcher's answer or a search writing `?q=` updates the page in place instead of holding it for an animation and dropping the keys typed meanwhile. `app/app.css` gains a `prefers-reduced-motion` rule that turns view transition animations off.

## 0.5.1

### Patch Changes

- [#235](https://github.com/softistx/alxia/pull/235) [`9d85fc8`](https://github.com/softistx/alxia/commit/9d85fc8817514d47776b7e29675b750dff7a002d) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The roadmap ships the `api` template's client errors under 0.5.1, and the docs index names them.

- [#234](https://github.com/softistx/alxia/pull/234) [`153ce3c`](https://github.com/softistx/alxia/commit/153ce3ceaac2bfb5be2619e0d28bd087cfb46247) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Troubleshooting for the two errors an `api` project's tests can meet through the typed client, `ValidationError` and `UndeclaredStatusError`, linked from the template's README and the guide, and a spec that holds the template's `@nxgt/httpyz` and `@nxgt/openapi-httpyz` ranges equal to `@alxia/create`'s own.

## 0.5.0

### Minor Changes

- [#232](https://github.com/softistx/alxia/pull/232) [`3465ac2`](https://github.com/softistx/alxia/commit/3465ac2f67458858388662afcf385ecdeb8d2283) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `api` template's tests call the app through `@nxgt/openapi-httpyz` over the generated `operations.ts`, with `@nxgt/httpyz`'s `fetch` being `app.fetch`, instead of `openapi-fetch`: each reply is a union narrowed on its status. A new project's devDependencies hold `@nxgt/httpyz` and `@nxgt/openapi-httpyz` in place of `openapi-fetch`.

## 0.4.3

### Patch Changes

- [#229](https://github.com/softistx/alxia/pull/229) [`5970afd`](https://github.com/softistx/alxia/commit/5970afd4c99bf048297077f1ae7ce36590c18a7e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects get the `@alxia/react-router` minor with `withAlxia(fn)`, `context.alxia`, and `ctx.server` under `react-router dev`.

## 0.4.2

### Patch Changes

- [#220](https://github.com/softistx/alxia/pull/220) [`098daa2`](https://github.com/softistx/alxia/commit/098daa2b1e431298e32be168ce367c583514b28a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install `@alxia/core` 0.14, so the templates match the alxia packages that now peer on `^0.14.0`.

## 0.4.1

### Patch Changes

- [#213](https://github.com/softistx/alxia/pull/213) [`2a77131`](https://github.com/softistx/alxia/commit/2a771316ce53a46d33df0dec11a77568f7990891) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `graphql` template's spec calls the app through `graphqlClient` from `@alxia/graphql/testing` instead of a hand-written helper.

- [#214](https://github.com/softistx/alxia/pull/214) [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the roadmap versions the `graphqlClient` spec of the `graphql` template as 0.4.1.

## 0.4.0

### Minor Changes

- [#198](https://github.com/softistx/alxia/pull/198) [`b1d7af1`](https://github.com/softistx/alxia/commit/b1d7af1c466aff102d4e49fc4036ea9127c09911) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `api` and `graphql` templates take an optional `TRUSTED_PROXIES`. In `src/env.ts` (`defineEnv`) it is comma-separated CIDR ranges or addresses, each validated, listed in `.env.example`; set, `src/context.ts`'s base is built with `proxy: trustProxy({ trusted, untrusted: 'refuse' })`, so a trusted proxy's `X-Forwarded-For` sets `ctx.ip` and a forwarding header from any other connection is refused, while a request with none, a health probe's, passes. Unset, nothing changes. Each template has a `src/proxy.spec.ts` that calls `app.fetch` with a stub peer; the READMEs, the guide and the deploying recipe say how.

### Patch Changes

- [#200](https://github.com/softistx/alxia/pull/200) [`79fbd81`](https://github.com/softistx/alxia/commit/79fbd81a9e1d9e72cbd9d733085fbc8d73d3ed72) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install `@alxia/core` with `app.all`, one route for every method at a path.

- [#202](https://github.com/softistx/alxia/pull/202) [`c7c994a`](https://github.com/softistx/alxia/commit/c7c994a48eeaa4b069bc81e0eeb73aa7217dd12e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `api` and `graphql` templates have a `src/env.spec.ts` that feeds `env.ts` a malformed `TRUSTED_PROXIES` and checks the error naming the entry, and the troubleshooting page has an entry for the 403 an untrusted peer gets.

## 0.3.5

### Patch Changes

- [#192](https://github.com/softistx/alxia/pull/192) [`3385725`](https://github.com/softistx/alxia/commit/33857253e8a67fc33f39884d58bdd55377ae2915) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install a core whose `ctx.ip` is canonical and whose `trustProxy` has `untrusted: 'refuse-all'`; the templates are unchanged.

## 0.3.4

### Patch Changes

- [#188](https://github.com/softistx/alxia/pull/188) [`17d28fe`](https://github.com/softistx/alxia/commit/17d28fe08a73e4c549f04b98411364ff5c6715f5) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install an `@alxia/core` whose guarded group refuses the 405 at its routes, so its `Allow` never tells an anonymous client what the guard keeps.

- [#190](https://github.com/softistx/alxia/pull/190) [`bc2573c`](https://github.com/softistx/alxia/commit/bc2573c7eb045fcfd954fa5457a340abefc32579) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install a core that has `trustProxy` and `originalUrl`; the templates are unchanged.

## 0.3.3

### Patch Changes

- [#183](https://github.com/softistx/alxia/pull/183) [`89aa1df`](https://github.com/softistx/alxia/commit/89aa1df408840165fca6eb189aabedc3fee498ba) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install a `@alxia/core` that has `app.fork()`; the templates are unchanged.

## 0.3.2

### Patch Changes

- [#166](https://github.com/softistx/alxia/pull/166) [`7cf96ea`](https://github.com/softistx/alxia/commit/7cf96ea0e9e05d0d1dad33fc315acdcf41d8f8da) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `matchesSpec` no longer fails on a route no operation declares. An app may serve routes its document does not describe (proxied, health, docs, hand-written) and still match it. It still throws on each operation with no route, which includes a route of another method or path than its operation. `strict: true` restores the exhaustive check, `exclude` and the `apiDocs()` and `health()` skips included; `matchesSpec` now returns a `MatchesSpecReport`, `{ extra: { method, path }[] }`, listing the undocumented routes without failing. The `api` template's spec test drops "and nothing else" from its title.
  
  Upgrading: to keep the old check, pass `strict: true`.

## 0.3.1

### Patch Changes

- [#165](https://github.com/softistx/alxia/pull/165) [`16c8ff2`](https://github.com/softistx/alxia/commit/16c8ff298cec31d4dded5244f6cadc234cbef30f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The README and the guide describe the `graphql` template's per-request DataLoader: `src/loaders.ts`, `createLoaders()`, the `Context` with `loaders`, the `Note.author` resolver and `dataloader` among its dependencies.

## 0.3.0

### Minor Changes

- [#161](https://github.com/softistx/alxia/pull/161) [`4f2daa4`](https://github.com/softistx/alxia/commit/4f2daa4da46fc0f6b50bd4a984ecd6f8a496cced) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `graphql` template batches `Note.author` with a DataLoader built per request in the `context` option, so a list of notes loads its authors in one call instead of one per note. `dataloader` is a new dependency of the generated project, and its spec asserts one batch for N notes.

## 0.2.0

### Minor Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `api` template's tests call the app through a typed client: openapi-fetch over the generated `paths.ts`, with `app.fetch` as its `fetch`, so no server runs and every path, body and reply in `src/app.spec.ts` is typed by `openapi.yaml`. One test keeps `app.request`.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Two new templates, and the list is now `minimal`, `api`, `graphql`, `react-router`. `minimal` is the one to try alxia with: `src/index.ts` is `alxia().get('/', ({ reply }) => reply(200, { hello: 'world' }))`, listening only when it is the entry, with a test through `app.request`, Biome and a Dockerfile that builds and holds `dist/` alone; no OpenAPI, no generator, one dependency. It is also the prompt's default. `graphql` serves GraphQL with `@alxia/graphql` and GraphQL Yoga, schema first: `schema.graphql` is the contract, `bun run generate` writes typed `Resolvers` with GraphQL Code Generator (committed, `generate --check` first in `verify`, the generator pinned exactly and kept by `KEPT_EXACT`), an inline middleware types `viewer` in every resolver, a subscription streams over server-sent events, `PORT` is read with `defineEnv`, and the tests POST `/graphql` through `app.request`. The `api` template now reads `PORT` and `API_KEY` with `defineEnv` from `@alxia/env` (`src/env.ts`), and its `.env.example` follows. `--template` and the prompt name the four templates; `PEER_RANGES` holds `graphql` and `graphql-yoga` to `@alxia/graphql`'s ranges.

### Patch Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install the `@alxia/core` with problem details, the `health()` probes and the graceful shutdown of `listen`. The `api` template answers alxia's own errors as RFC 9457 problems (`alxia({ errors: "problem" })`, its `openapi.yaml` declaring the 400 as a `ValidationProblem` in `application/problem+json`); the `api` and `graphql` templates mount `health()` (`GET /health`, `GET /ready`) before their routes. The `minimal`, `api` and `graphql` templates no longer install their own `SIGINT` and `SIGTERM` handlers: `listen` drains the app and exits on them.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The templates' server prints `@alxia/core`'s route table in dev, through `listen({ onListen })`, and `listening on <url>` in production.
  
  `bun start` runs the build with `NODE_ENV=production`, in every template, so a project started outside its image is not in dev.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Every template's `dev` script sets `NODE_ENV=development` (`NODE_ENV=development bun --hot src/index.ts`, `NODE_ENV=development react-router dev`), since alxia's dev helps — the route table, a 404's hint, a 500's error page — are now on under `development` alone. The `api` template's `API_KEY` defaults to `dev-key` only when `NODE_ENV` is `development` or `test`: anywhere else it is required, and the app does not start without it, where it used to accept `dev-key` in production. The `graphql` template drops its `NODE_ENV` variable, which defaulted to `development`: GraphiQL follows `graphql()`'s default, the app's dev switch. Its `.env.example` leaves `API_KEY` and `API_DOCS` commented out, since Bun loads `.env` on `bun start` too, where they would give production the development key and a public `/docs`.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects install `@alxia/openapi` with `apiDocs`: the `api` template serves its API reference at `/docs`, from `openapi.yaml` imported into the bundle (`import spec from "../openapi.yaml"`), so the image, which holds `dist/` alone, needs no copy of the file. It is on in development and off elsewhere unless `API_DOCS=true`. `@alxia/openapi` moves from the template's `devDependencies` to its `dependencies`.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs are organised around tasks. Each README and docs index links the new "Start in 5 minutes" and the recipes of the repository (authentication, a spec-first CRUD, a GraphQL API, file uploads, SSE and WebSockets, testing, errors, health and shutdown, caching and rate limiting, deploying), whose code is type-checked. `@alxia/core`'s README names the four templates of `bun create @alxia`. `@alxia/redis`'s roadmap gains its 0.2.0 entry and says which release removed `app.plugin(idempotency(…))`, and its troubleshooting entry for a handle that wires nothing carries `@nxgt/redis` 0.5's whole message. The tables of contents of the `@alxia/env` and `@alxia/janus` troubleshooting pages link the right headings.

## 0.1.7

### Patch Changes

- [#135](https://github.com/softistx/alxia/pull/135) [`3c00925`](https://github.com/softistx/alxia/commit/3c00925eead5f8409d23f1920ac07f92fbe72c00) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `api` template pins `@nxgt/openapi-codegen` at exactly 0.7.0, which writes alxia's own 400 body, validates `in: cookie` parameters as `cookies` and supports named server-sent events; its committed `src/generated/` is regenerated.

## 0.1.6

### Patch Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects no longer install `@alxia/client`, which is retired: the `api` template's spec calls the app with `app.request()`. alxia is OpenAPI spec first, so a typed client is generated from the API's OpenAPI document, with a generator such as `@nxgt/openapi-codegen`.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New projects get the `@alxia/core` minor with the middleware model, and the API template is written in it: `requireKey` is a `defineMiddleware` that answers 401 before the body is read, then `validate({ body })` and `responds({ 201 })` stand among the route's middlewares, in place of a list of hooks and a schema. Its spec checks that a request without the key is refused before its body is.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `api` template mounts its routes with `base.plugin(todoRoutes)`, `@alxia/core`'s new method for plugins, and its docs say that `route(operation)` checks the handler's reply against the spec, an auth middleware's 401 being sent as it is.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `api` project is split across files: `src/context.ts` holds the base the routes read and registers it with `@alxia/core`'s `Register`, `src/routes/todos.ts` binds the operations with `defineRoutes()` and imports no app, and `src/app.ts` is `base.plugin(todoRoutes)`.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `api` template is OpenAPI spec first. `openapi.yaml` describes its operations, `GET /todos`, `POST /todos` and `GET /todos/{id}`; `bun run generate` runs `@nxgt/openapi-codegen` with its `alxia` option into `src/generated/`, which is committed, so the project and its image build with no generation step; `src/routes/todos.ts` binds each route with `route(operations.createTodo, requireKey, handler)`; and `src/app.spec.ts` asserts `matchesSpec` from `@alxia/openapi`. `bun run verify` starts with `bun run generate --check`, which fails when `src/generated/` is not what `openapi.yaml` gives. New projects install `@alxia/openapi` at the version this release was published beside, and `@nxgt/openapi-codegen` pinned exactly and kept at that version, so `bun run verify` passes in a fresh project whatever a later generator release writes. Biome is pinned exactly too, moved to the newest patch of its minor.

## 0.1.5

### Patch Changes

- [#120](https://github.com/softistx/alxia/pull/120) [`78c8874`](https://github.com/softistx/alxia/commit/78c88747deef9923030b755b503afa4cecba5f4d) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Both templates now ship Biome, set up: a `biome.json` of the project's own (Biome's recommended rules, two spaces and double quotes, imports sorted, Tailwind's directives read in the `react-router` project's CSS, `dist/`, `build/` and `.react-router/` skipped), `@biomejs/biome` as a devDependency pinned exactly, which the command moves to the newest patch of the same minor and keeps exact, and the scripts `lint`, `format`, `check` (`biome check --write`), `check:ci` (`biome ci`, named so since `bun ci` is Bun's install) and `verify` (`check:ci`, `typecheck`, then `test` or `build`). `.vscode/` recommends Biome's extension and formats on save. A new project passes `bun run check:ci` with no finding; the `api` template is now in that style, and Biome formatted three files of React Router's scaffold once. The name given to the command now also replaces the template's own (`my-api`, `my-app`) in the project's other files, as its README's `docker build -t` and `docker run`.

## 0.1.4

### Patch Changes

- [#117](https://github.com/softistx/alxia/pull/117) [`77d98d0`](https://github.com/softistx/alxia/commit/77d98d046e3fe7dae866ece6ccfe0c9617f4fa8c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Every template's `Dockerfile` now runs the app on `oven/bun:1-alpine`, the build stages staying on `oven/bun:1`: each image is about 130 MB, where it was about 345 MB, and still runs as the non-root `bun` user. The `api` project's `src/server.ts` stops the app on `SIGINT` and `SIGTERM`, so `docker stop` no longer waits for its timeout. A native addon built for glibc alone does not load on Alpine: the troubleshooting page says to put the final stage back on `oven/bun:1`.

## 0.1.3

### Patch Changes

- [#115](https://github.com/softistx/alxia/pull/115) [`5da0f5e`](https://github.com/softistx/alxia/commit/5da0f5e1e5c715c12aa1d789c370b73d229b5147) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Every template's `Dockerfile` builds, and the image holds the build output alone, no `node_modules`. The `api` template's builds `dist/server.js` (now `--minify --sourcemap=linked`) and runs it; its `start` runs `bun dist/server.js` after `bun run build`, where it ran `src/server.ts`. The `react-router` template's copies `build/` alone, which `@alxia/react-router`'s plugin now bundles whole. New projects get that `@alxia/react-router`.

## 0.1.2

### Patch Changes

- [#113](https://github.com/softistx/alxia/pull/113) [`a74d045`](https://github.com/softistx/alxia/commit/a74d0455d5e8a4d97fe63d73dc45b1f763ba9a8b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `api` template is now plain files that the command copies, as the `react-router` one is, and it gains the base files a project needs to ship: a `Dockerfile` on `oven/bun:1` that installs the production dependencies with `--frozen-lockfile` and runs `src/server.ts` as the image's non-root `bun` user, a `.dockerignore`, and a `.env.example` naming `PORT` and `API_KEY`. Its `start` script now runs `bun src/server.ts`, since Bun runs the TypeScript as it is; `bun run build` still bundles `dist/server.js` for a host with no `node_modules`. Its README has a section each for developing, testing, building and Docker.

## 0.1.1

### Patch Changes

- [#112](https://github.com/softistx/alxia/pull/112) [`c808d83`](https://github.com/softistx/alxia/commit/c808d836381bbcfb6a05b921483bfb088a1eb909) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `react-router` template's `Dockerfile` now builds and runs the app on Bun, in place of React Router's Node one: multi-stage on `oven/bun:1`, the production dependencies in a stage of their own, `bun run build`, then `bun build/server/index.js` as the image's non-root `bun` user. `docker build` works in a new project as it is written. The project's `README.md` gives Bun's commands where React Router's wrote npm's: `bun install`, `bun dev`, `bun run build`, and `bun.lock` among the files to deploy.

- [#110](https://github.com/softistx/alxia/pull/110) [`f918ed0`](https://github.com/softistx/alxia/commit/f918ed0ded1866d2ba7a914e82c20b0e7a2995b8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `react-router` template is now plain files that the command copies: React Router's official template, as `create-react-router` wrote it, shipped in the package with alxia's layer. `create-react-router` no longer runs, and the "is not what this @alxia/create expects" refusals are gone. alxia's own packages now resolve at creation like every other dependency, to the newest within the ranges this release was published with. Right after a release, when the registry does not serve that exact version yet, the newest release of the same minor is written instead, so `bun install` no longer fails with `No version matching "^0.3.1"`.

## 0.1.0

### Minor Changes

- [#108](https://github.com/softistx/alxia/pull/108) [`7a3ca53`](https://github.com/softistx/alxia/commit/7a3ca53fb7369ba2f1c87aa3633a39f61c30457a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A new package, `@alxia/create`: `bun create @alxia [dir] [--template api|react-router]` writes a new alxia app — an API with Zod, a route hook, a spec and the typed client, or React Router's official template with `@alxia/react-router` added — with its dependencies at the newest versions alxia's peers accept.
