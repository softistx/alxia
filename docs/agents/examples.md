# examples/

## `examples/`

`examples/` holds applications, not packages. Each is `private` and
unscoped, and declares the packages by their npm range (`^0.1.0`), as a
user's app would, not by `workspace:^`: Bun links a range a workspace
member satisfies to that member, and `changeset version` moves the ranges
with each release (measured on a simulated minor of core). They are workspace
members, so one `bun install` covers them and Biome lints them, each in
its own style when it has a `biome.json`. The root `typecheck` and `test`
run theirs after the packages' (`scripts/workspace.ts <script> packages
examples`), so an example that no longer compiles or answers fails CI like
a package. The release scripts never see them: `publish.ts`,
`verify-artifacts.ts` (through `scripts/artifacts/packages.ts`) and
`check-nxgt-versions.ts` read `packages/*` alone, and a spec of each says
so. `newest-peers.ts` and `newest-majors.ts` take their ranges from
`packages/*` alone too, then move an example's own copy of each peer they
pinned (`followPins`), since two copies of vite do not work together. An
example's other dependencies still float in those jobs. Every example
defines `typecheck` and `test`, which the root runs. A change
confined to `examples/` needs no changeset. The convention is nxgt-data's.

| example | what it shows |
| --- | --- |
| `examples/react-router` | React Router's official template (`bunx create-react-router@latest`, committed as generated), then `@softistx/alxia-react-router` added in four changes (`bun add`, `alxia()` in `vite.config.ts`, `dev: NODE_ENV=development react-router dev` and `start: NODE_ENV=production bun build/server/index.js`, a `bunfig.toml`), the template's Node `Dockerfile` replaced by a multi-stage one, built on `oven/bun:1.5.0` and run on `oven/bun:1.5.0-alpine`, whose image holds `build/` alone, then an optional `app/server.ts`. That file holds `createServer()` with logger, compress and secure-headers with a nonce per request and a policy the pages pass, a cookie session deriving `user`, `POST /api/todos` validated by Zod, `getLoadContext` and the `Register` declaration. On top of the template: `app/root.tsx`'s `<Outlet />` wrapped in React's `<ViewTransition>`, its `update` `"none"` unless the pathname changed, so a fetcher's answer or a new `?q=` does not animate, and `app/app.css`'s `prefers-reduced-motion` rule (React Router 8.5 deprecates its own view transition options for it; `scripts/regenerate-react-router-template.ts` adds both to the template), `app/entry.server.tsx` as the one-line re-export of `@softistx/alxia-react-router/entry` (which hands the router the response's nonce, so no `@react-router/node`); `app/root.tsx` is React Router's own and passes no nonce by hand; the home loader reading `alxia.user` through `withAlxia` (and `test/route-types.ts` proving its types under typegen), a sign-in action, a todo form with a 400, and a page streamed behind `<Await>`. `app/server.spec.ts` builds it and runs `bun build/server/index.js` on a free port, `app/server-dev.spec.ts` starts `react-router dev` on a free port to check the nonce on every script there, and `app/server-default.spec.ts` builds a copy without `app/server.ts` to check the default server (their helpers are in `test/server-helpers.ts`). |
