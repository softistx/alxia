# @softistx/alxia-react-router

> Moved from `@alxia/react-router`: see the [migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md).

[alxia](https://www.npmjs.com/package/@softistx/alxia) as the HTTP server of a
[React Router](https://reactrouter.com) framework app, server rendered,
under Bun. One Vite plugin and no server file: the pages are served by
alxia in `react-router dev` and from the build. When you want more,
`app/server.ts` adds the app's middlewares — logger, compression, sessions,
guards — and an `/api` beside the pages, and each loader reads what those
middlewares built, typed.

## Quick start

### A new app

```sh
bunx @softistx/alxia-create my-app --template react-router
cd my-app
bun dev
```

[`@softistx/alxia-create`](https://www.npmjs.com/package/@softistx/alxia-create) writes React
Router's official template with everything below already done: this
package and `@softistx/alxia` installed, `alxia()` in `vite.config.ts`, the
`bunfig.toml`, `start` on Bun, Biome, and a `Dockerfile` that builds on
`oven/bun` and runs `build/` alone on Alpine. Its dependencies are
moved to the newest releases alxia accepts.

### An existing React Router app

Start from the official template, `bunx create-react-router@latest`, or your
own app, and make four changes.

**1. Install** alxia and this package:

```sh
bun add @softistx/alxia @softistx/alxia-react-router
```

The `@softistx` packages are public on npmjs: no token or scope entry is needed.
A 401 or 404 on install usually means a registry mirror or a stale scope entry
in your `bunfig.toml` ([troubleshooting](docs/troubleshooting.md#get-httpsregistrynpmjsorgsoftistx---401-or-404-on-a-softistx-package)).

**2. Add the plugin** to `vite.config.ts`. It can go anywhere in `plugins`:

```diff
+import { alxia } from "@softistx/alxia-react-router/vite";
 import { reactRouter } from "@react-router/dev/vite";
 import tailwindcss from "@tailwindcss/vite";
 import { defineConfig } from "vite";

 export default defineConfig({
-  plugins: [tailwindcss(), reactRouter()],
+  plugins: [tailwindcss(), reactRouter(), alxia()],
   resolve: {
     tsconfigPaths: true,
   },
 });
```

**3. Run the scripts on Bun**, with a `bunfig.toml`:

```toml
# bunfig.toml, beside package.json
[run]
bun = true
```

The `react-router` CLI starts with `#!/usr/bin/env node`. Where a node is
installed, `bun run dev` would run it on Node, and alxia's server needs
Bun. `bun = true` makes `bun run` start it on Bun. Without it, the dev
server stops at startup with
[`alxia-react-router: react-router dev is running on Node, …`](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#alxia-react-router--is-running-on-node-and-alxias-server-runs-on-bun-).

**4. Start with Bun**, in `package.json`:

```diff
-    "start": "react-router-serve ./build/server/index.js",
+    "start": "NODE_ENV=production bun build/server/index.js",
```

With the `bunfig.toml` in place, the template's `dev`, `build` and
`typecheck` scripts are unchanged. alxia's dev helps follow React Router's
mode, on under `react-router dev`; `bunx @softistx/alxia-create` writes
`NODE_ENV=development react-router dev` as `dev`, so that the app's own
`Bun.env` reads agree:

- **`bun run dev`**: every request Vite does not answer itself (pages,
  data, `/api`, an upgrade to a `ws` route) reaches alxia, with HMR.
- **`bun run build`** writes `build/server/index.js`, a server you can run.
- **`bun run start`** serves the pages and the client build. It listens on
  `PORT` (3000) and `HOST` (`0.0.0.0`), and shuts down gracefully on
  `SIGTERM`: the requests in flight finish, then the `onStop` hooks run.

After a build, `bunx --bun vite preview` serves that built server through
Vite's preview server, as `bun run start` would: the pages, `/api`, the
client's files and the app's middlewares. So does React Router's prerendering.

`@softistx/alxia` and `react-router` 8 are peers, and `vite` 7 or 8 is an
optional peer, for `/vite`; `react` 19 is an optional peer, for `/pwa/react`, `/fetcher`, `/lists`, `/navigation` and `/oauth/react`; `jose` 6 is an optional peer, for `/oidc` and `/clavix`; `@softistx/material` 3.357 or later is an optional peer, for `/clavix/react`. The six `workbox-*`
packages (`workbox-core`, `workbox-expiration`, `workbox-navigation-preload`,
`workbox-precaching`, `workbox-routing`, `workbox-strategies`) are optional
peers too, for `/pwa/worker` (the [PWA section](#installable-and-offline-pwa) has the install line). `@softistx/alxia-proxy` is an optional peer, for `/mcp` (`bun add @softistx/alxia-proxy`); `/mcp` also reads `@softistx/alxia`'s `MCP_RELAY_PATHS`. `react-hook-form` (7.55 or later) is an optional peer: `SectionForm`, the form `useSectionSave` and `useRowSave` take from `/fetcher`, is the shape of its `useForm()` result. `@softistx/graphql-client` (`^0.9.0 || ^0.10.0 || ^0.11.0 || ^0.12.0 || ^0.13.0`) is an optional peer, for `/subscription/react` (`bun add @softistx/graphql-client`). `/errors` imports `react-router`, a required peer that is already installed. The package declares no dependency.

Its `typescript` peer is 6 or 7. The template's TypeScript 5.9 typechecks,
but `bun add` warns about it; `bun add -d typescript@^6` silences the
warning.

### Dev tunnels and other hostnames

Vite refuses any `Host` but `localhost` and `.localhost`. To open `vite dev`
(or `vite preview`) on a public name, such as a dev tunnel's, list it in
`DEV_ALLOWED_HOSTS`, comma-separated; a leading dot allows the subdomains:

```sh
DEV_ALLOWED_HOSTS=my-app-mac.example.com bun run dev
DEV_ALLOWED_HOSTS=.example.com,other.example.com bun run dev
```

Or in `vite.config.ts`, with `alxia({ allowedHosts: ['my-app-mac.example.com'] })`.
Both are added to `server.allowedHosts` and `preview.allowedHosts`, beside
what the app's own config sets; an app that set `allowedHosts: true` keeps
it, and alxia never sets it. Unset, nothing changes. HMR works over the
tunnel's 443 websocket unless the app pins `hmr.clientPort`.
`.example.com` lets any subdomain reach the dev server; prefer exact names.
See [troubleshooting](docs/troubleshooting.md) for Vite's `Blocked request`.

## Customising: `app/server.ts`

Start from the default server, written out:

```sh
bunx alxia-react-router reveal
```

It writes `app/server.ts` (or the file `alxia({ entry })` names):
`createServer()` with `beforeAll`, `configure` and `getLoadContext`
commented, and the `Register` declaration. It refuses to overwrite a file
already there; `--force` overwrites it. Run it from the app's root, once
`@softistx/alxia-react-router` is installed.

The examples use `@softistx/alxia-logger` (`bun add @softistx/alxia-logger`); any middleware
works the same way (`use` the observers first). The Vite plugin picks the file up in dev and in the build:

```ts
// app/server.ts
import { logger } from '@softistx/alxia-logger';
import { createServer } from '@softistx/alxia-react-router';

const server = createServer({
	configure: (app) =>
		app
			.use(logger())
			.get('/api/health', ({ reply }) => reply.ok({ ok: true }))
			.derive(({ request }) => {
				const name = request.headers.get('x-user');
				return { user: name === null ? null : { name } };
			}),
});

export default server;

// What alxiaOf(context) reads in the loaders.
declare module '@softistx/alxia-react-router' {
	interface Register {
		server: typeof server;
	}
}
```

`configure` receives the alxia app and returns it, so what it builds is
typed. The plugin wires React Router's build, the mode and the client
folder.

A request runs through `beforeAll`, then the client's files, then
`configure`, then the pages. So a guard in `configure` does not block the
login page's JavaScript.

### A health probe

`health` declares a probe ahead of everything: before `beforeAll`, the
client's files and every middleware, so it needs no session and sets no
cookie. It answers `200` `ok` as `text/plain`, with `cache-control: no-store`.

```ts
// app/server.ts
import { createServer } from '@softistx/alxia-react-router';

// Stand-in for your dependency's ping.
const db = { ping: async () => true };

export default createServer({
	// 503 `unavailable` when the check returns false, throws, rejects or
	// outlasts `timeout` (1 000 ms by default). `undefined` counts as healthy.
	health: { path: '/health', check: () => db.ping(), timeout: 500 },
});
```

`health: '/health'` alone is the same without a check. The probe is
liveness only, not a `/ready`: it is `@softistx/alxia`'s `health()` mounted with
`format: 'text'` and `ready: false`, so for readiness checks and the JSON
report mount `health()` itself on another `path`, as below. Being core's
probe, it is left out by `@softistx/alxia-openapi`'s `matchesSpec`
(`isHealthRoute`).

To add `/ready` beside the probe, mount core's `health()` in `beforeAll` on
another path, since `health()` also declares `/health` by default:

```ts
import { health } from '@softistx/alxia';
import { createServer } from '@softistx/alxia-react-router';

export default createServer({
	health: '/health', // text liveness, first of all
	beforeAll: (app) =>
		app.plugin(health({ path: '/live', checks: { database: () => true } })),
});
```

## Reading the context in a loader

What alxia's middlewares built for a request reaches a loader, an action or
a middleware in three forms, each the same object, typed by the `Register`
declaration above:

| Form | Use it |
| --- | --- |
| `withAlxia(fn)` | with the generated `Route.LoaderArgs` and `Route.ActionArgs`: `alxia` beside the arguments |
| `alxiaOf(context)` | inside a plain function, or with a type argument where nothing is registered |
| `context.alxia` | with `LoaderFunctionArgs` and `ActionFunctionArgs` from `react-router` |

```ts
// app/routes/home.tsx
import { type AlxiaArgs, withAlxia } from '@softistx/alxia-react-router';
import type { Route } from './+types/home';

export const loader = withAlxia(({ alxia }: Route.LoaderArgs & AlxiaArgs) => {
	alxia.log.info('home'); // typed: what configure built
	return { name: alxia.user?.name ?? 'anonymous' };
});
```

`withAlxia` returns a function of React Router's arguments alone, with
`fn`'s return type: `Route.ComponentProps['loaderData']` and
`useLoaderData<typeof loader>` read what `fn` returns. It works for an
action, and for a middleware, whose `next` it passes on.

`alxiaOf(context)`, in a plain function:

```ts
import { alxiaOf } from '@softistx/alxia-react-router';

export async function action({ context }: Route.ActionArgs) {
	const { user, log } = alxiaOf(context);
	log.info('saved', { by: user?.name });
	return { ok: true };
}
```

How each is typed:

- with the `Register` declaration above, by that server: reading something
  no middleware derives is a compile error;
- without it, `AlxiaArgs<typeof server>` or `alxiaOf<typeof server>(context)`
  names the server;
- with neither, by the base `@softistx/alxia`'s own `Register` names
  (`context: typeof base`), when the app has one;
- with none of them, `BaseContext`.

This package's `Register` wins over core's: the server's app is the base
and all `configure` adds after it.

### The shorthand: `context.alxia`

The same object, with no import and no call, where the arguments are
react-router's own types:

```ts
import type { LoaderFunctionArgs } from 'react-router';

export function loader({ context }: LoaderFunctionArgs) {
	const { user, server } = context.alxia;
	return { name: user?.name ?? 'anonymous' };
}
```

With the generated `Route.LoaderArgs` it is there at runtime, but `tsc`
reports `Property 'alxia' does not exist on type
'Readonly<RouterContextProvider>'` (TS2339): react-router's `./internal`
types, which the generated route types read, point at its development
build, a second declaration of `RouterContextProvider` that no package can
augment. Use `withAlxia` there until react-router ships one declaration.
[More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#property-alxia-does-not-exist-on-type-readonlyroutercontextprovider)

### The server: `server`

`alxiaOf(context).server` is the `Bun.Server` serving the request, core's
`ctx.server`: its `publish` reaches the app's [WebSocket](#websockets)
subscribers from an action.

```ts
export async function action({ context }: Route.ActionArgs) {
	alxiaOf(context).server?.publish('todos', JSON.stringify({ changed: true }));
	return { ok: true };
}
```

It is the listening server behind `bun build/server/index.js`. Under
`react-router dev` and `vite preview`, Vite's server is `node:http`, so it is
the `Bun.Server` the app's sockets are relayed to, on a loopback port:
`publish` reaches them, but its `url` is that port's, not Vite's, and its
`requestIP` and `timeout` know nothing of a request Vite took. Through
`app.request(…)`, as in a test, it is `undefined`.
It is not `Register`'s `server`, which names what `createServer()` returned
for the types.

[More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/typing-the-loaders.md#typing-the-loaders)

## A CSP nonce

Two headers middlewares from `@softistx/alxia-secure-headers`: `pageHeaders` in
`configure` for the pages (a policy with a fresh nonce per request, and
`Cache-Control: private, no-store`), and `secureHeaders` without a policy in
`beforeAll` for the client's files (`nosniff`, CORP, HSTS), which a
middleware in `configure` never reaches. `@softistx/alxia-react-router/entry` reads the
nonce with `nonceOf(loadContext)`, and React Router puts it on every script it
renders, so `script-src` needs no `'unsafe-inline'`:

```ts
// app/server.ts
const production = process.env['NODE_ENV'] === 'production';

export default createServer({
	beforeAll: (app) =>
		app.use(
			secureHeaders({
				contentSecurityPolicy: false,
				strictTransportSecurity: production
					? 'max-age=31536000; includeSubDomains'
					: false,
			}),
		),
	configure: (app) => app.use(pageHeaders({ https: production })),
});
```

The template has no `entry.server.tsx`; the package's own is one line:

```ts
// app/entry.server.tsx
export { handleRequest as default, streamTimeout } from '@softistx/alxia-react-router/entry';
```

To customise the entry, reveal React Router's and add the nonce yourself
([an entry of your own](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/csp-nonce.md#an-entry-of-your-own)).

`nonceOf` returns `undefined` when no middleware set a nonce, so the entry works
with or without secure-headers: neither package depends on the other. Any
`derive` that returns a string `nonce` works the same.
[More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/csp-nonce.md#a-csp-nonce)

## The document: nonce and boot scripts

`@softistx/alxia-react-router/document` renders the CSP nonce in the root, on the
server and in the browser, with `react` as its only import. The nonce comes
from `pageHeaders` ([A CSP nonce](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/csp-nonce.md)).
The server render provides it around the router; `useNonce()` reads it there,
and in the browser reads the one the document's scripts carry, so hydration
finds the attribute it rendered. `InlineScript` is an inline script with
that nonce, for a theme's boot script, which must run before the first
paint:

```tsx
// app/root.tsx
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router';
import {
	CspNonceMeta,
	InlineScript,
	useNonce,
} from '@softistx/alxia-react-router/document';
import { themeBootScript } from '<your theme library>';

const THEME_BOOT = themeBootScript();

export function Layout({ children }: { children: React.ReactNode }) {
	const nonce = useNonce();
	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<meta charSet="utf-8" />
				<InlineScript code={THEME_BOOT} />
				<CspNonceMeta />
				<Meta />
				<Links nonce={nonce} />
			</head>
			<body>
				{children}
				<ScrollRestoration />
				<Scripts />
			</body>
		</html>
	);
}

export default function App() {
	return <Outlet />;
}
```

`THEME_BOOT` is your theme library's own boot script. With `/entry`,
`<Scripts>` and `<ScrollRestoration>` take the nonce from `<ServerRouter nonce>`
and need no prop. `<Links>` does not suppress the hydration warning for its
critical-CSS `<style nonce>` in development, so pass it `useNonce()`, as above;
`useNonce()` also serves `InlineScript`, `CspNonceMeta` and any script or style
the app inserts. An entry of your own
wraps the router:

```tsx
// app/entry.server.tsx (inside handleRequest)
import { nonceOf } from '@softistx/alxia-react-router';
import { DocumentNonce } from '@softistx/alxia-react-router/document';
import { ServerRouter } from 'react-router';

<DocumentNonce nonce={nonceOf(loadContext)}>
	<ServerRouter context={routerContext} url={request.url} />
</DocumentNonce>;
```

> The `InlineScript` code is written unescaped: keep it a constant of the
> app, never user input. It throws a `TypeError` on `</script` or `<!--`
> ([the message](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#typeerror-inlinescript-the-code-contains-script-or----which-ends-or-confuses-the-script-element-escape-it-such-as-script-inside-a-string)).
> A nonced page must never be made `public` by a route's `headers` export: a
> shared cache would hand the same nonce to every visitor.

### The page's language

`createPageLanguage` gives the root the page's language for `<html lang>` and
a route's `meta`, and `textDirection` the `dir` that goes with it. The server
side, negotiating the request's language from a cookie and `Accept-Language`,
is [`@softistx/alxia-language`](https://github.com/softistx/alxia/blob/develop/packages/language/README.md):

```ts
// app/server.ts
import { language } from '@softistx/alxia-language';
import { createServer } from '@softistx/alxia-react-router';

const server = createServer({
	configure: (app) =>
		app.use(language({ supported: ['en', 'fr', 'ar'], fallback: 'en', order: ['cookie', 'header'] })),
});
export default server;
declare module '@softistx/alxia-react-router' {
	interface Register { server: typeof server }
}
```

```ts
// app/language.ts: one instance, imported by the root and the routes
import { createPageLanguage } from '@softistx/alxia-react-router/document';

export const { pageLanguage, metaLanguage, chooseLanguage, useChosenLanguage } =
	createPageLanguage({ languages: ['en', 'fr', 'ar'], fallback: 'en' });
```

```tsx
// app/root.tsx
import { type AlxiaArgs, withAlxia } from '@softistx/alxia-react-router';
import { textDirection } from '@softistx/alxia-react-router/document';
import { useRouteLoaderData } from 'react-router';
import { metaLanguage, pageLanguage, useChosenLanguage } from './language';
import type { Route } from './+types/root';

const titles = { en: 'Home', fr: 'Accueil', ar: 'الرئيسية' };

// the root loader returns alxia.language, set by the middleware
export const loader = withAlxia(({ alxia }: Route.LoaderArgs & AlxiaArgs) => ({ language: alxia.language }));

export function Layout({ children }: { children: React.ReactNode }) {
	const data = useRouteLoaderData<typeof loader>('root');
	const language = pageLanguage(data?.language);
	useChosenLanguage(); // re-renders the shell when the menu picks a language
	return (
		<html lang={language} dir={textDirection(language)} suppressHydrationWarning>
			{/* … */}
		</html>
	);
}

export const meta: Route.MetaFunction = ({ matches }) => [
	{ title: titles[metaLanguage(matches)] },
];
```

- `pageLanguage(language)` is the supported language, else the fallback. In
  the browser the one picked with `chooseLanguage(language)` wins, and the
  last one seen stands in when the root's data is gone. On the server it
  remembers nothing: one module serves every request.
- `metaLanguage(matches)` reads `matches[0].loaderData.language`.
- `useChosenLanguage()` is the picked language, or `undefined`; it
  re-renders on a pick, and is `undefined` in the server render so
  hydration matches.
- `textDirection(tag)` is `'rtl'` for `ar`, `fa`, `he`, `ur`, `ps`, `yi`,
  `dv`, `ckb`, `sd` and `ug` (and the legacy `iw` and `ji`), else `'ltr'`, reading the base tag whatever its
  case (`ar-EG`, `AR`). A script subtag is not read: `az-Arab` is `'ltr'`.
- A fallback outside `languages` throws
  ([the message](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#typeerror-createpagelanguage-the-fallback--is-not-one-of-the-languages-got-)).
  An error page keeps the root's data, so it keeps the language, except
  for a URL that matches no route or a root loader that threw: there it
  shows the last language seen in the browser, or the fallback ([why](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#the-error-page-shows-in-the-fallback-language)).

[More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/document.md)

## The entry

`@softistx/alxia-react-router/entry` is `entry.server.tsx` for an app on Bun, server
only: it streams the shell, waits for the whole page for a bot and in SPA
mode, answers HEAD with no body, and gives the router the response's CSP
nonce (`nonceOf`) and `DocumentNonce`. It renders with the web stream
renderer, so no `@react-router/node` and no `node:stream`. `react-dom` and
`isbot` (needed only without an `isBot` option) are optional peers, which React Router's templates install.

```tsx
// app/entry.server.tsx
export { handleRequest as default, streamTimeout } from '@softistx/alxia-react-router/entry';
```

To change `streamTimeout`, the nonce, the bot check or the error report,
`createEntry({ streamTimeout, nonce, isBot, rootData, onError })` returns
`{ handleRequest, streamTimeout }`.

[More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/document.md#the-entry)

## WebSockets

A `ws` route in `configure` connects under `react-router dev`, under
`vite preview` and from the build alike, with nothing else to write:

```ts
// app/server.ts
import { createServer } from '@softistx/alxia-react-router';

export default createServer({
	configure: (app) =>
		app
			.derive(({ request }) => ({ user: request.headers.get('x-user') }))
			.ws('/api/echo', {}, {
				open: (socket) => socket.send({ hello: socket.data.user ?? 'anonymous' }),
				message: (socket, message) => socket.send({ echo: String(message) }),
			}),
});
```

In dev, the plugin hands each upgrade Vite does not claim (its HMR, its
`server.proxy`) to the app, run by `Bun.serve` as `listen` runs it: the
middlewares before the route, a refusal's status, `socket.data`, `publish`. An
edit to the server is used from the next connection. An action's
`alxiaOf(context).server.publish` reaches those sockets too
([The server](#the-server-server)).
[More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/beside-the-pages.md#websockets)

## Options

```ts
// app/server.ts
import { forwardedIp, trustProxy } from '@softistx/alxia';
import { logger } from '@softistx/alxia-logger';
import { createServer } from '@softistx/alxia-react-router';
import { greetingContext } from './context'; // createContext<string>('unset'), in app/context.ts

export default createServer({
	beforeAll: (app) => app.use(logger()), // runs before the client's files too
	configure: (app) => app.get('/api/health', ({ reply }) => reply.ok({ ok: true })),
	getLoadContext: (_ctx, context) => context.set(greetingContext, 'hello'),
	proxy: trustProxy({ trusted: ['10.0.0.0/8'] }), // behind a TLS proxy: request.url is the public URL
	// ip: forwardedIp({ trusted: 2 }), // or only the client address, request.url untouched (not with proxy)
	listen: { idleTimeout: 30 }, // its port and hostname, if given, win over PORT and HOST
	onListen: (server) => console.log(`up on ${server.url}`),
});
```

`prefetchCache` is on by default: the browser reuses for the click the data a
prefetched link brought, for five seconds and never across a write. `false`
turns it off. [More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/link.md#the-answer-the-click-reuses)

`proxy` is `alxia({ proxy })`'s option: behind the proxies it names,
`ctx.ip` is the client's and React Router's `request.url` the URL the
client asked for, `https://` and the public host, so a loader can build an
absolute link from it; from any other connection the forwarded headers are
ignored. A server of your own gives `alxia({ proxy })` the same option.

`ip` is `alxia({ ip })`'s option, for an app that wants the client address
(rate limits, audit) and nothing else:
`createServer({ ip: forwardedIp({ trusted: 2 }) })` sets `ctx.ip` from the
second `X-Forwarded-For` entry from the right, and React Router's
`request.url` stays the connection's own URL, whatever `X-Forwarded-Host` or
`X-Forwarded-Proto` a client wrote (the raw headers are still on the request:
do not build a link from them). Give `ip`
or `proxy`, not both: `createServer` throws, as `alxia()` does. [More](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/serving.md#behind-a-proxy-proxy)

`build`, `mode` and `client` override what the plugin wires;
`client: false` serves no client files, so you can serve them yourself.
A server of your own, with no plugin, calls `reactRouter(app, { build,
client })` itself. [More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/customising-the-server.md#escape-hatches)

## The client's files

In a build, `build/client` is served before `configure`'s middlewares:

| path | `Cache-Control` |
| --- | --- |
| `/assets/*`, the hashed bundles | `public, max-age=31536000, immutable` |
| every other top-level file or folder, the copies of `public/` | `public, max-age=3600` |

A missing asset gets alxia's JSON 404, not a page. In dev, Vite serves
these files.

`react-router build` also writes `.br` and `.gz` copies beside every
compressible file of the client build (JavaScript, CSS, HTML, SVG, JSON,
text, XML, web manifests, source maps, WebAssembly, icons, fonts) of at least 1 kB, and the server sends the one a
browser accepts, with `Content-Encoding` and `Vary: Accept-Encoding`, the
`Cache-Control` above unchanged. `alxia({ precompress: false })` writes none,
`alxia({ precompress: { minSize: 4096 } })` moves the threshold, and
`createServer({ precompressed: false })` (or `reactRouter(app, {
precompressed: false })`) serves the files as they are, behind a proxy that
compresses. [More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/beside-the-pages.md#compressed)

## Leaving the pages out of `matchesSpec`

An API under `/api`, spec first, is checked against its OpenAPI document
by [`@softistx/alxia-openapi`](https://www.npmjs.com/package/@softistx/alxia-openapi)'s
`matchesSpec` (`bun add -d @softistx/alxia-openapi`), which reads `app.routes`. The
catch-all and the client's files are routes too, and no operation of the
document: left alone, they only come back as `extra`, and `strict: true`
makes them fail:

```ts
// app/server.test.ts
import { test } from 'bun:test';
import { matchesSpec } from '@softistx/alxia-openapi';
import { isReactRouterRoute } from '@softistx/alxia-react-router';
import type { ServerBuild } from 'react-router';
import { operations } from './generated/alxia';
import server from './server';

test('the API routes every operation of openapi.yaml, and nothing else', async () => {
	const build: ServerBuild = await import(new URL('../build/server/index.js', import.meta.url).href);
	const app = server.create({ build });
	matchesSpec(app, operations, { strict: true, exclude: isReactRouterRoute });
});
```

`isReactRouterRoute` is true for each route this package declared, so
`matchesSpec` checks your own routes alone, under `strict`.

## Built for Bun

The server build runs on Bun, so the plugin builds it for Bun, with
nothing to configure. In Vite's `ssr` environment, in dev and in the
build, it adds:

- the `bun` export condition, to `resolve.conditions` and
  `resolve.externalConditions`: a package that exports a `bun` variant is
  bundled, and loaded in dev, as that variant;
- `bun` and `bun:*` to `resolve.builtins`: Bun's own modules stay imports
  of `build/server/index.js`;
- `build.target: 'esnext'`, where Vite's default targets browsers;
- in the build only, `resolve.noExternal: true`: every package is bundled
  into `build/server/index.js`, so `build/` runs with no `node_modules`.
- `/entry`, `/document` and `/clavix/react` inlined, in dev by an alias and
  in the build, so they share the app's `react-router` and
  `@softistx/material`, and the contexts its providers fill, even when the
  package is external.

```ts
// app/server.ts: Bun's modules, bundled as they are
import { createServer } from '@softistx/alxia-react-router';
import { Database } from 'bun:sqlite';

const db = new Database(':memory:');

export default createServer({
	configure: (app) =>
		app.get('/api/sqlite', ({ reply }) =>
			reply.ok(db.query('select sqlite_version() as version').get()),
		),
});
```

What the app sets wins: its own conditions and builtins are kept, `bun` is
added beside them, and a `build.target` it set is left as it is.
`ssr.target` stays `node`, and no polyfill is added; an app that sets
`ssr.target: 'webworker'` itself gets none of this, only Vite's defaults.
A package that cannot be bundled, a native addon, stays external when the
app names it, and every package does with `ssr.external: true`:

```ts
// vite.config.ts: sharp imported from node_modules at runtime
export default defineConfig({
	ssr: { external: ['sharp'] },
	plugins: [reactRouter(), alxia()],
});
```

The
[guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/how-it-works.md#built-for-bun)
has each option and why.

## Docker

A multi-stage `Dockerfile` on Bun's official images, built on Debian's
and run on Alpine's, as `@softistx/alxia-create`'s
`react-router` template ships it. For an app from `create-react-router`,
it replaces the template's, which runs on Node. The build is
self-contained, so the image holds `build/` alone, no `node_modules`:

```dockerfile
FROM oven/bun:1.5.0 AS build
WORKDIR /app
COPY package.json bun.lock* bunfig.toml* ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM oven/bun:1.5.0-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/build ./build
USER bun
EXPOSE 3000
CMD ["bun", "--no-install", "build/server/index.js"]
```

```sh
docker build -t my-app .
docker run -p 3000:3000 my-app
```

Keep the template's `.dockerignore`, and commit `bun.lock`. The server
runs as the non-root `bun` user, on `PORT` (3000). The
[guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/deploying.md#docker)
has the commented file, and what to copy for a package left external.

## Installable and offline (PWA)

`@softistx/alxia-react-router/pwa` holds what an installable app shares and that has
no UI: the service worker's contract, which requests it caches and which
responses it may store, the precache list read from a build, the
registration and update notice, the web app manifest, and the cleaning at
sign-out. It imports nothing, so the worker, a build script, the page and
the server can all import it. The worker itself is `startWorker` in
`/pwa/worker`, its build `buildWorker` in `/pwa/build`, the hooks are in
`/pwa/react` (`react`, an optional peer) and `noCache` in `/pwa/server`; this
package never reads `import.meta.env`, so the app passes `enabled`.

With `app/service-worker.ts` in the app, `react-router build` writes
`build/client/service-worker.js` itself: `alxia()` bundles the file after the
client build, with the precache list written in, and there is no script to
add. It needs Bun (`bun --bun react-router build`, or a `bunfig.toml` with
`[run] bun = true`). `alxia({ worker: 'app/pwa/worker.ts' })` names another file
and `alxia({ worker: false })` builds none. `alxia({ worker: { precacheRoutes: 'root' } })` (e.g. `plugins: [reactRouter(), alxia({ worker: { precacheRoutes: 'root' } })]`) precaches only the client entry and the root route, leaving the other routes' code to be cached when visited; `precacheFiles` adds files such as manifest icons and `maxPrecacheBytes` (4 MiB) fails a build whose precache grows past it (`"shell"`, the entry and the root CSS, by default; `"all"` is about 10 MB for a real app; a `RegExp` or `(routeId) => boolean` adds routes).

The worker bundles Workbox, whose six packages are optional peers:

```sh
bun add -d workbox-core workbox-expiration workbox-navigation-preload workbox-precaching workbox-routing workbox-strategies
```

```ts
// file: app/pwa-contract.ts
// Shared by the worker and the page: every cache is named `my-app-<kind>-<version>`.
import { defineWorkerContract } from '@softistx/alxia-react-router/pwa';

export const workerContract = defineWorkerContract({ cachePrefix: 'my-app' });
```

```ts
// file: app/service-worker.ts
import { startWorker } from '@softistx/alxia-react-router/pwa/worker';
import { workerContract } from './pwa-contract';

startWorker({ contract: workerContract });
```

```tsx
// file: app/root.tsx
import { manifestHref } from '@softistx/alxia-react-router/pwa';
import { useServiceWorker } from '@softistx/alxia-react-router/pwa/react';
import { Outlet } from 'react-router';

// The browser reads the manifest to offer the install.
export function links() {
	return [{ rel: 'manifest', href: manifestHref('en') }];
}

// A production build only, never under `react-router dev`.
export default function App() {
	useServiceWorker({ enabled: import.meta.env.PROD });
	return <Outlet />;
}
```

```ts
// file: app/server.ts
import { createServer } from '@softistx/alxia-react-router';
import {
	MANIFEST_HEADERS,
	MANIFEST_PATH,
	SERVICE_WORKER_URL,
	webAppManifest,
} from '@softistx/alxia-react-router/pwa';
import { noCache } from '@softistx/alxia-react-router/pwa/server';

// beforeAll runs before the client's files: the worker's script is
// revalidated. The manifest is a route, served with its own headers.
export default createServer({
	beforeAll: (app) => app.use(SERVICE_WORKER_URL, noCache),
	configure: (app) =>
		app.get(MANIFEST_PATH, ({ reply }) => {
			const manifest = webAppManifest({
				name: 'My app',
				description: 'My installable app',
				lang: 'en',
				themeColor: '#1e40af',
				backgroundColor: '#ffffff',
			});
			return reply(200, JSON.stringify(manifest), { headers: MANIFEST_HEADERS });
		}),
});
```

The manifest names four icons (`MINIMAL_2023_ICONS`): put
`pwa-64x64.png`, `pwa-192x192.png`, `pwa-512x512.png` and
`maskable-icon-512x512.png` in `public/`, which `@vite-pwa/assets-generator`'s
`minimal2023Preset` writes from one image. A browser offers the install with
a 192 and a 512.

The worker serves a page load from `public/offline.html` when the network
fails, and the build needs the file:

```html
<!-- file: public/offline.html -->
<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<meta http-equiv="Content-Security-Policy" content="default-src 'none'" />
		<title>Offline</title>
	</head>
	<body>
		<h1>You are offline</h1>
		<p>Check your connection and try again.</p>
	</body>
</html>
```

Set `routeDiscovery: { mode: 'initial' }` in `react-router.config.ts`, so a
client navigation offline to a route never visited finds its modules
([more](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#offline-a-client-navigation-to-a-route-never-visited-shows-the-offline-page)):

```ts
import type { Config } from '@react-router/dev/config';

export default { ssr: true, routeDiscovery: { mode: 'initial' } } satisfies Config;
```

An app that built its worker with a script of its own has steps to drop:
[moving from a build script of your own](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/pwa.md#moving-from-a-build-script-of-your-own).

For a build pipeline of your own, `buildWorker` from `/pwa/build` does what
`alxia()` does. It needs Bun and runs after `react-router build`:

```ts
// file: scripts/build-worker.ts
import { buildWorker } from '@softistx/alxia-react-router/pwa/build';

await buildWorker({ file: 'app/service-worker.ts' });
```

The [PWA guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/pwa.md)
has the worker's options, the offline page, the manifest route, the update
banner and the rest.

## Trusted Web Activity (Android)

An Android app that opens the site full screen is verified against
`/.well-known/assetlinks.json`. `assetLinks` serves it from the package name and
the signing certificates' SHA-256 fingerprints, and serves nothing without a config:

```ts
import { createServer } from '@softistx/alxia-react-router';
import { ASSET_LINKS_PATH, assetLinks } from '@softistx/alxia-react-router/twa';

export default createServer({
	beforeAll: (app) =>
		app.use(
			ASSET_LINKS_PATH,
			assetLinks({
				packageName: 'com.example.app',
				fingerprints: ['14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5'],
			}),
		),
});
```

`/twa` imports `@softistx/alxia` only. A bad fingerprint (32 bytes, colon-separated,
uppercase hex) throws when the server is made. The signed app itself is built
with `bunx alxia-react-router twa`, which writes Bubblewrap's
`twa-manifest.json`, builds the `.aab` and prints the fingerprint to list here.
See the
[guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/twa.md).

## An API's refusals, worded for the page

`@softistx/alxia-react-router/errors` has no UI; its one runtime import is `react-router`, never `@softistx/alxia`. It
holds the shape of a GraphQL API's refusal, declared structurally (no `@softistx/graphql-client` at
runtime), a REST API's RFC 9457 problem reply (`problemError`), the request id an API echoes, the page a request is for, the
catalogue of the API's messages an app keeps, the words of a form's checks,
the provider that fills the catalogue in the browser, the wording of a refusal, the loaders and actions that answer with it, the JSON actions (CSRF check) with their fetcher hook, and what a failed call to the API becomes (`apiCallFailure`):

```ts
import { isApiErrorLike, nextOf, requestIdOf } from '@softistx/alxia-react-router/errors';

export function describe(error: unknown, request: Request) {
	return isApiErrorLike(error)
		? { code: error.code, status: error.status, next: nextOf(request.url) }
		: undefined;
}

export const idOf = (response: Response) => requestIdOf(response);
```

The catalogue is an instance made with the app's ICU formatter. A form's checks
read it through `apiCodeResolver`, and the provider fills it from the root's data:

```ts
import {
	ApiMessagesProvider,
	apiCodeResolver,
	createApiMessages,
} from '@softistx/alxia-react-router/errors';

type Language = 'en' | 'fr';

export const apiMessages = createApiMessages<Language>({
	format: (message) => message, // the app's ICU formatter goes here
});

export const resolver = apiCodeResolver(apiMessages, {
	translate: (key) => key,
	language: () => 'en',
});

// In the root: <ApiMessagesProvider messages={apiMessages} value={data.catalogue}>…
export const provider = ApiMessagesProvider({
	messages: apiMessages,
	value: { en: {}, fr: {} },
	children: null,
});
```

A failed call is worded in the page's language by `createApiErrors`:

```ts
import { createApiErrors } from '@softistx/alxia-react-router/errors';
import { apiMessages } from './api-messages';

export const apiErrors = createApiErrors<'en' | 'fr'>({
	messages: apiMessages,
	unavailable: (language) => (language === 'en' ? 'Unavailable' : 'Indisponible'),
});

// In an action's catch: { message, status }, or undefined (rethrow it).
export const refusal = (error: unknown) => apiErrors.apiRefusal(error, 'en');
```

A loader throws the API's error as a route error, with the call's request id
for the error page; an action answers a refusal as data:

```ts
import { errorRequestId, routeError } from '@softistx/alxia-react-router/errors';
import { apiErrors } from './api-errors';

// In a loader's catch: a 401, 403, 404 or 503 ApiError becomes a route error.
export const thrown = (error: unknown) => routeError(error);

// In the root's ErrorBoundary: the reference the user can quote.
export const reference = (error: unknown) => errorRequestId(error);

// A fetcher's action: { ok: true, …value }, or { ok: false, error } with a status.
export const rename = (run: () => Promise<{ title: string }>) =>
	apiErrors.fetcherResult('en', { intent: 'rename' }, run);

// A form's action: { ok: true, value }, or the form's errors with a status.
export const create = (run: () => Promise<{ id: string }>) =>
	apiErrors.submitForm('en', run, (path) =>
		path === 'todo.title' ? 'title' : undefined,
	);
```

A caught `data(body, { status })` value or `Response` (what `oauthConsent`'s action throws) is
recognised with `isRouteRefusal(value)`, and `routeRefusalStatus(value)` reads its status:

```ts
import { routeRefusalStatus } from '@softistx/alxia-react-router/errors';

export const signedOut = (value: unknown) => routeRefusalStatus(value) === 401;
```

JSON actions refuse a post from another site, and read a Standard Schema's input:

```ts
import { jsonActions, useJsonFetcher } from '@softistx/alxia-react-router/errors';
import { z } from 'zod';

// Behind a TLS proxy named with createServer({ proxy }), nothing to set; else: origin: () => process.env.APP_ORIGIN
export const { readInput } = jsonActions();

const schema = z.object({ title: z.string().min(1) });

export async function action({ request }: { request: Request }) {
	return readInput(request, schema); // 400 when the input is refused
}

// In the component: const { post, busy } = useJsonFetcher<typeof action>();
```

A call that failed is turned into what a loader throws, and logged with the API's request id, by `apiCallFailure(error, { api, operation: operationName(document), requestId })`
(your own `execute` calls it in its `catch`). For a refusal without a code, the line also names the failing field's path, and GraphQL's own schema message
(never another message, which could quote input; [more](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/errors.md#a-refusal-without-a-code)):

```ts
import { apiCallFailure, operationName } from '@softistx/alxia-react-router/errors';
import type { DocumentNode } from 'graphql';

export function failed(error: unknown, document: DocumentNode, requestId?: string, signal?: AbortSignal) {
	return apiCallFailure(error, { api: 'my-api', operation: operationName(document), requestId, signal });
}
// In execute(): catch (error) { throw failed(error, document, requestId, signal); }
```

The API's catalogue is read and kept fresh by `createErrorCatalogue`; the root's
middleware awaits `freshAll()`, its loader returns `clientMessages()` and
`server.ts` calls `warm()`:

```ts
import { createErrorCatalogue } from '@softistx/alxia-react-router/errors';
import { apiMessages } from './api-messages';

export const catalogue = createErrorCatalogue<'en' | 'fr'>({
	messages: apiMessages,
	languages: ['en', 'fr'],
	read: async (language) => fetchCatalogue(language), // { version, messages }
	versions: async () => fetchVersions(), // { en: '…', fr: '…' }
	ttlMs: () => Number(process.env.CATALOGUE_TTL_MS ?? 60_000),
	clientCodes: ['validation.errors.required'],
});

declare function fetchCatalogue(
	language: string,
): Promise<{ version: string; messages: { code: string; message: string; params: { name: string; kind: 'TEXT' }[] }[] }>;
declare function fetchVersions(): Promise<{ en: string; fr: string }>;

// The root's middleware: await catalogue.freshAll();
// The root's loader: return { messages: catalogue.clientMessages() };
// server.ts, at startup: catalogue.warm();
```

The [errors guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/errors.md)
has the rest.

## Sessions for a BFF

An app that renders its pages and calls a GraphQL API that signs users in
with `@softistx/janus` keeps the API's token in its own HttpOnly cookie.
`@softistx/alxia-react-router/session` holds that session's server side, built on
`/errors`; `/session/react` holds the page's hooks around it (`useSignOut`, `useLinkParam`, `useLinkFragment`,
`useCodeField`); `/session/model` imports nothing and is safe in a component.
`/session` and `/session/model` add no peer; `/session/react` needs `react`, an optional peer.

```ts
// app/session.server.ts
import { sessionCookies, signInFlow } from '@softistx/alxia-react-router/session';
import { errors, json } from './errors.server'; // createApiErrors, jsonActions
import { SignOutMutation, execute } from './api.server';

export const cookies = sessionCookies({
	session: 'my-app_session',
	challenge: 'my-app_challenge',
	secure: !import.meta.env.DEV,
});

export const signIn = signInFlow({
	cookies,
	errors,
	json,
	revoke: (token, request) =>
		execute(SignOutMutation, {}, { token, signal: request.signal }),
	attemptsLeft: (count, language) => `${count} tries left`,
});
```

```ts
// app/routes/sign-in.tsx
export async function action({ context, request }: Route.ActionArgs) {
	const { language } = alxiaOf(context);
	json.requireJsonPost(request); // a form posted before hydration goes back
	const input = await json.readInput(request, SignInInput);
	return signIn.signInStep(
		async () => toAnswer((await execute(SignInMutation, input)).signIn),
		{ request, language, next: signIn.nextParam(request), extra: {} },
	);
}
```

A signed-in answer redirects to `next` (kept on the site by `safeNext`) with
the session cookie set; a second factor goes to the code page; a refusal stays
on the form, where `refused` may add typed fields of its own beside the message
(`{ message, fields }`). `stepUpSteps` asks for a code before a sensitive action, and
`authLinks` serves the pages a mail's link opens. The
[session guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/session.md)
has a complete sign-in route and the rest.

A password sign-in of your own gets `createSignInThrottle` from the same
subpath: failures per key within a window, a bounded number of keys, a global
bucket that delays rather than locks, and a cap on concurrent password
hashes. It is per process.

```ts
import { createSignInThrottle } from '@softistx/alxia-react-router/session';

const throttle = createSignInThrottle({ max: 5, windowMs: 15 * 60_000 });

const seconds = throttle.wait(email); // 0 when allowed
if (seconds > 0) return tooMany(seconds);
const checked = await throttle.verify(() => Bun.password.verify(password, hash));
if (checked.busy) return tryLater();
if (!checked.value) {
	throttle.fail(email);
	return refused();
}
throttle.clear(email);
```

Past the global limit the default is a refusal for every key. To only slow
attempts down, use `globalMode: 'delay'`: `wait(key)` then answers per key
alone, and `globalDelay()` gives a delay in milliseconds that grows with the
failures past `globalMax` and stops at `maxDelayMs` (3 000 by default).

```ts
const throttle = createSignInThrottle({
	globalMax: 20,
	globalWindowMs: 15 * 60_000,
	globalMode: 'delay',
	maxDelayMs: 3_000,
});

const delay = throttle.globalDelay(); // 0 below globalMax
if (delay > 0) await Bun.sleep(delay);
```

## A GraphQL subscription for the browser

`@softistx/alxia-react-router/subscription` exposes subscriptions of your API to the
browser through a resource route, without giving it the token or a way to
write its own document. `allow` maps each operation name to the document the
server sends for it; the client names an operation and sends variables, and
its own `query` and `extensions` are ignored. The bearer comes from the
session, both methods refuse a cross-site request, a heartbeat keeps the
stream open, the browser leaving aborts the upstream request, and an upstream
429 is passed on with its `retryAfter`. It speaks GraphQL over SSE in distinct
connections mode, so `graphql-sse` works against it. It imports nothing and adds no peer.

```ts
// app/routes/events.ts
import { alxiaOf } from '@softistx/alxia-react-router';
import {
	createSubscriptionProxy,
	type SubscriptionArgs,
} from '@softistx/alxia-react-router/subscription';
import { print } from 'graphql';
import type { RouterContextProvider } from 'react-router';
import { RoomEventsDocument } from '../generated/graphql';
import { cookies } from '../session.server';

const events = createSubscriptionProxy({
	endpoint: 'https://api.example.com/graphql',
	allow: { RoomEvents: print(RoomEventsDocument) },
	getToken: (request) => cookies.token(request),
	// the route's context is the second argument: send the trusted client address
	headers: (
		request,
		{ context }: SubscriptionArgs<Readonly<RouterContextProvider>>,
	) => ({
		'x-forwarded-for': context ? alxiaOf(context).ip : null,
		'accept-language': request.headers.get('accept-language'),
	}),
});

export const loader = events.loader; // GET
export const action = events.action; // POST
```

See the [subscription guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/subscriptions.md)
for the rules, the options and the errors.

### Keep it alive in the page: `useLiveSubscription`

`@softistx/alxia-react-router/subscription/react` is the browser side. It wraps
`useSubscription` of `@softistx/graphql-client/react` (an optional peer, `^0.9.0 || ^0.10.0 || ^0.11.0 || ^0.12.0 || ^0.13.0`,
under a `GraphQLProvider`) and owns what a long-lived stream needs: reconnect
with a growing wait (1 s doubling to 30 s), a stop on a 401 or any 4xx repeating
cannot change, a 429's `retryAfter` honoured, events older than the highest
version seen per key dropped, and a debounced revalidate after every reopen but
the first (nothing is replayed).

```tsx
import { useLiveSubscription } from '@softistx/alxia-react-router/subscription/react';
import { useRevalidator } from 'react-router';

function Room({ id }: { id: string }) {
	const revalidator = useRevalidator();
	const { status, retry } = useLiveSubscription(
		RoomChangedDocument,
		{ id },
		{
			keyOf: (event) => event.room.id,
			versionOf: (event) => event.room.version,
			onChange: (event) => setRoom(event.room), // fresh events only
			revalidate: () => revalidator.revalidate(),
		},
	);
	return status === 'stopped' ? <button onClick={retry}>Reconnect</button> : null;
}
```

Leave out `versionOf` and `revalidate` for a stream whose every event is the
whole state (a presence list): every event is delivered and a reopen reads
nothing. See the [subscription guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/subscriptions.md#keep-it-alive-in-the-page).

## An API's MCP and OAuth endpoints on the app's origin

`@softistx/alxia-react-router/mcp` serves the API's MCP server and its OAuth endpoints
on the app's own origin, so an MCP client only ever talks to the BFF.
`mcpRelay` is a `beforeAll` plugin: it relays `/mcp`, `/oauth/authorize`,
`/oauth/token`, `/oauth/register`, `/oauth/revoke`,
`/.well-known/oauth-authorization-server` and
`/.well-known/oauth-protected-resource/mcp` to the API. `/oauth/consent` (your
consent route) and every other path stay the app's. The list is `MCP_RELAY_PATHS` of `@softistx/alxia`, which the API can guard with
`requireProxySecret` so it accepts them from the relay alone ([MCP guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/mcp.md#let-the-api-accept-them-from-the-relay-alone)).

The relay runs on `@softistx/alxia-proxy`, an optional peer the app installs:
`bun add @softistx/alxia-proxy` (without it, see
[Cannot find package '@softistx/alxia-proxy'](./docs/troubleshooting.md#error-cannot-find-package-softistxalxia-proxy-from-softistxalxia-react-routerdistmcpindexjs)).

```ts
// app/server.ts
import { createServer } from '@softistx/alxia-react-router';
import { mcpRelay } from '@softistx/alxia-react-router/mcp';

export default createServer({
	beforeAll: (app) =>
		app.plugin(
			mcpRelay({
				api: 'https://api.internal:3000',
				secret: { header: 'x-app-proxy-secret', value: process.env.API_PROXY_SECRET ?? '' },
			}),
		),
});
```

The client's `Authorization`, `Origin`, method and body go through unchanged;
its Cookie never does and no session Bearer is added. `X-Forwarded-For` is
the client address the app resolved (set `createServer({ proxy })` behind a
trusted proxy), and the shared secret header is set on every request so the
API can trust it. Bodies over 256 KiB on `/mcp` and 64 KiB on `/oauth/*` are a
413. The response keeps its status, streamed body (SSE included),
`WWW-Authenticate` and `Retry-After`; the API's `Set-Cookie` is dropped (the relay sets one cookie of its own, below) and a
`Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` and
`X-Content-Type-Options: nosniff` are added.

A pending consent request is bound to the browser that opened it. When
`/oauth/authorize` is answered with a redirect to the app's own origin and
consent path, the relay sets an httpOnly, `SameSite=Lax` cookie naming the
request (never for a redirect to another host). `oauthConsent` reads it, hands
its `caller` a `binding` and, with `requireBinding: true`, answers the expired
state to a request this browser did not open:

```ts
mcpRelay({ api, secret, consent: { origin: 'https://app.example' } }); // consent: false turns it off

const consent = oauthConsent({
	// …
	requireBinding: true,
	origin: 'https://app.example', // the relay's consent.origin: both name the cookie alike
	caller: (request, binding) => ({ token: cookies.token(request), headers: binding.headers }),
});
```

See the [MCP relay guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/mcp.md) for the rules, the options and the errors.

### Media through the BFF

`@softistx/alxia-react-router/media` serves and uploads the API's `@softistx/alxia-media` files
on the app's own origin: the browser never calls the API or the bucket.
`proxyMediaRead` (`GET`, `HEAD`) and `proxyMediaWrite` (`PUT`, `DELETE`) are the
`loader` and `action` of a `/media/*` resource route. It checks the request is
same-site, sends the session's Bearer (never the browser's cookie, Authorization
or API key), answers a `413` for an upload that declares more than the kind's
`maxBytes` before calling the API, streams both bodies, forwards `Range`,
`If-None-Match` and `If-Range`, and passes the API's status and headers through.
A write needs a session (`getToken`, else 401), unless `anonymous: true` lets one go on with no token, for an upload the API authorizes by something else. Opt-in: `onRefusal` / `onSuccess` to word the answers, `forwardQuery` to pass query parameters to the API, `requireHeaders` to demand a header on writes (403 `header_required`). It imports nothing. The page uploads with `uploadMedia` from `@softistx/alxia-react-router/media/client` (progress, abort, typed refusals). Do not apply a `Cache-Control: no-store` middleware to `/media`.

```ts
// app/routes.ts: route('media/*', 'routes/media.ts')
// app/routes/media.ts
import { proxyMediaRead, proxyMediaWrite, type MediaProxyOptions } from '@softistx/alxia-react-router/media';
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

declare function sessionToken(request: Request): string | null;

const options: MediaProxyOptions = {
	api: 'https://api.internal:3000',
	kinds: { avatars: { maxBytes: 512 * 1024 } },
	getToken: (request) => sessionToken(request),
};

export const loader = (args: LoaderFunctionArgs) => proxyMediaRead(args, options);
export const action = (args: ActionFunctionArgs) => proxyMediaWrite(args, options);
```

Opt-in extras on the same `options`:

```ts
import type { MediaProxyOptions } from '@softistx/alxia-react-router/media';

const extras: Partial<MediaProxyOptions> = {
	forwardQuery: ['x', 'y', 'size'], // PUT /media/avatars?x=10&y=20&size=256 reaches the API
	requireHeaders: { 'x-example-client': 'example-ui' }, // else a write is a 403 header_required
	onRefusal: ({ code }) => ({ ok: false, error: code }),
	onSuccess: ({ body }) => ({ ok: true, key: (body as { key: string }).key }),
};
```

A Clavix account's picture has its own loader, `accountPictureRelay`, for `GET /media/accounts/:accountId/picture?v=` (the API half is `clavixPictureHandler` in `@softistx/alxia-clavix/picture`). It is same-site only, checks the id and version before the API is called, answers `signedOut` without a session, forwards `If-None-Match`, `Range`, `If-Range` and `Accept-Language`, signs the request through `signRequest` (Bearer or DPoP) or, for a sender that sends and retries itself, hands it to `send` and streams the status and cache headers back. The page builds the `src` with `accountPictureUrl(id, pictureVersion)` from `/media/client`.

```ts
import { accountPictureRelay } from '@softistx/alxia-react-router/media';
import { redirect } from 'react-router';

declare function hasSession(request: Request): Promise<boolean>;
declare function signedRequest(upstream: Request, source: Request): Promise<Request>;

export const loader = accountPictureRelay({
	upstream: 'https://api.example.com',
	hasSession,
	signedOut: () => {
		throw redirect('/sign-in');
	},
	signRequest: (upstream, source) => signedRequest(upstream, source),
});
```

A DPoP sender that signs by method and URL, performs the fetch itself and retries on `use_dpop_nonce` passes `send` instead of `signRequest` (exactly one of the two; passing both or neither is a compile error):

```ts
declare function signSendAndRetry(upstream: Request, source: Request): Promise<Response>;

export const loader = accountPictureRelay({
	upstream: 'https://api.example.com',
	hasSession,
	signedOut: () => {
		throw redirect('/sign-in');
	},
	// Signs, sends, answers a nonce challenge and retries: returns the final Response.
	send: signSendAndRetry,
});
```

The relay filters that `Response` as before (status, allowed headers, streamed body; a 401 is `signedOut`, a redirect a 502). `send` replaces `fetch` too; the `timeout` aborts `upstream.signal`, which the sender should pass on to its own requests and retries.

See the [media guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/media.md) for the rules, the options and the refusals.

## A UI library's links through React Router

A design system that renders its links through a component of its own (a
`LinkComponentProvider`) hands it an `href`, while React Router's `Link` takes
`to`. `@softistx/alxia-react-router/link` (`react` and `react-router` are its only
imports) exports the adapter, so no app copies it:

```tsx
// app/root.tsx
import { RouterLink } from '@softistx/alxia-react-router/link';

<LinkComponentProvider component={RouterLink}>
	<Outlet />
</LinkComponentProvider>
```

A link prefetches on intent; `prefetch="none"` opts a link out. [More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/link.md#prefetch-on-intent)

## A fetcher's fresh answer

A keyed fetcher outlives its page, so a `useEffect` on its data replays an
earlier visit's answer on remount. `@softistx/alxia-react-router/fetcher` (`react` and
`react-router` are its imports) calls your handler once per new answer:

```tsx
import { useJsonFetcher } from '@softistx/alxia-react-router/errors';
import { useFetcherAnswer } from '@softistx/alxia-react-router/fetcher';

const { fetcher } = useJsonFetcher<typeof action>('save');
const answer = useFetcherAnswer(fetcher, (result) => toast(result.message));
```

To react only when a write succeeded (close the dialog that sent it), `useFetcherDone(fetcher, (result) => result.ok, () => setOpen(false))` runs the callback once per new accepted answer, and not again when the dialog reopens with the fetcher's old data.

When the answer alone is needed, `useJsonFetcher`'s `post` resolves with it, a refusal included, once the fetcher is idle again (`undefined` when replaced, unmounted or unanswered):

```tsx
// id from the row, toast from your toaster, action from the route
const { post } = useJsonFetcher<typeof action>('delete');
const onDelete = async () => {
	const answer = await post({ intent: 'delete', id }); // undefined: replaced, unmounted or unanswered
	if (answer && !answer.ok) toast(answer.error);
};
```

To await one submission's answer as a Promise that rejects on a refusal (a confirm dialog whose `onConfirm` stays open and shows the error until it settles), `useFetcherPromise` resolves with the next new answer, or rejects with an `Error` when your `refusal(answer)` returns a message:

```tsx
import { useJsonFetcher } from '@softistx/alxia-react-router/errors';
import { useFetcherPromise } from '@softistx/alxia-react-router/fetcher';

const { fetcher, post } = useJsonFetcher<typeof action>('delete');
const run = useFetcherPromise(fetcher, {
	refusal: (result) => (result.ok ? undefined : result.error),
});
// a confirm dialog that stays open, and shows the error, while this rejects
const onConfirm = () => run(() => post({ intent: 'delete', id }));
```

When the reload removes the caller (a row deleting itself), add
`settleOn: 'answer'` and the Promise settles on the action's answer, before the
loaders revalidate.

A resource route loaded for what is typed (a typeahead, a preview): one load
after a pause, from a minimum length, the previous answer kept (`stale`) until
the new one lands, and a retry:

```tsx
import { useDebouncedFetcher } from '@softistx/alxia-react-router/fetcher';

const { data, stale, state, retry } = useDebouncedFetcher<Found>(
	typed,
	(q) => `/suggest?${new URLSearchParams({ q })}`,
	{ minLength: 2, delayMs: 250 },
);
```

A screen with no real-time channel reads its data again every N ms, **only while the page is visible**, and at once when a hidden page comes back after more than N ms. `useRevalidateOnFocus` has no timer: it revalidates once when the user returns after being away:

```tsx
import { useFetcher } from 'react-router';
import {
	useRevalidateOnFocus,
	useVisibleInterval,
	useVisibleRevalidation,
} from '@softistx/alxia-react-router/fetcher';

// inside a component: the route's loaders, every minute
useVisibleRevalidation(60_000);

// or no timer: once when the user comes back after 30 s away (the default)
useRevalidateOnFocus({ minHiddenMs: 30_000 });

// any callback, such as a fetcher's load; `enabled: false` pauses it
const fetcher = useFetcher<Counts>();
useVisibleInterval(() => void fetcher.load('/counts'), 300_000, {
	enabled: !menuOpen,
});
```

See the [fetcher guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/fetcher.md).

### Saving a section or a row in place

A read-only record edited card by card posts one section to the route's action.
`sectionAction` (`/errors`) answers it and `useSectionSave` (`/fetcher`) shows
the answer: field refusals under the fields (the first focused), a stale
version as a `notice` with a reload, a reset from `record` on success. The hook
is headless: `notice` is data for your own alert.

```tsx
// action: `const { intent, ...input } = await readJson(request)`, then
return sectionAction(apiErrors, 'en', intent, () => api.update(input), {
	fieldOf: (path) => (path.startsWith('input.') ? path.slice(6) : undefined),
	isStale: (error) => isVersionConflict(error), // yours
});

// component
const { onSubmit, busy, notice, onCancel } = useSectionSave({
	form, // React Hook Form's useForm() fits
	intent: 'update-identity',
	toInput: (values) => (changed(values) ? { ...values, version } : null),
	record,
	onSaved: () => setEditing(false),
});
```

`useRowSave` is the same for one row of a list, posting the version the row was
opened on. See the [fetcher guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/fetcher.md#saving-a-section-or-a-row-in-place-usesectionsave-userowsave).

## Flow docs per role and a help panel

`@softistx/alxia-react-router/help` loads the flows an app documents per role
(`docs/flows/<name>.<lang>.md`, a front-matter and one `##` section per step,
four WebP captures per screenshot) and answers the ones for the current screen.

```ts no-check
// app/help.ts
import { loadHelpFlows } from '@softistx/alxia-react-router/help';

export const help = loadHelpFlows({
	docs: import.meta.glob('/docs/flows/*.md', { query: '?raw', import: 'default', eager: true }),
	captures: import.meta.glob('/docs/flows/captures/*.webp', { query: '?url', import: 'default', eager: true }),
	lang: 'fr', // fallbackLang: none by default
});
```

`useHelpFlows(help, { roles })` returns the flows, the tabs and the role to
preselect; `bunx alxia-react-router help check` fails the green bar when a
screen has no flow, a flow cites an unknown route, or a capture is missing. See
the [flow docs guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/help.md).

`HelpPanel` is the header's help button with its sheet, loaded on the first
open (headless: the button and the sheet are yours), and `useGuideRole` is the
state of a role guide reader:

```tsx no-check
import { HelpPanel } from '@softistx/alxia-react-router/help';

<HelpPanel
	load={() => import('./help').then((m) => m.bundle)}
	loadSheet={() => import('./help-sheet')}
	sheetProps={{ itemId }} // the sheet's own props: HelpPanelSheetProps & { itemId: string }
	language={language}
	roles={roles}
	renderButton={({ onOpen }) => <button type="button" onClick={onOpen}>Help</button>}
	onLoadError={() => toast.error('The help could not be loaded')}
/>;
```

`sheetProps` reaches the sheet next to `help`, `roles`, `open` and `onOpenChange`. A failure of either import calls `onLoadError` once and the next open retries.
The [flow docs guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/help.md#the-lazy-panel-helppanel)
has the complete example and the [role guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/help.md#the-role-guide-useguiderole).

## A list whose state is the URL

`@softistx/alxia-react-router/lists` (`react` and `react-router` are its only imports; every hook renders on the server)
holds the three hooks a search, filters and a "load more" button need.

```tsx
// app/routes/users.tsx
import { usePagedRows, useSameRouteLoading, useSearchChange } from '@softistx/alxia-react-router/lists';
import type { Route } from './+types/users';

const USERS = Array.from({ length: 45 }, (_, i) => `user ${i + 1}`);

// ?q=<search>&after=<cursor>: 20 rows a page, `next` is null on the last one
export function loader({ request }: Route.LoaderArgs) {
	const url = new URL(request.url);
	const q = url.searchParams.get('q') ?? '';
	const start = Number(url.searchParams.get('after') ?? 0);
	const found = USERS.filter((name) => name.includes(q));
	const rows = found.slice(start, start + 20);
	return { rows, next: start + 20 < found.length ? String(start + 20) : null };
}

export default function Users({ loaderData }: Route.ComponentProps) {
	const change = useSearchChange(); // drops ?after on every change
	const reloading = useSameRouteLoading(); // another search of this page: show the skeleton
	const { rows, next, loading, error, loadMore } = usePagedRows(loaderData, (page) => page.rows);
	return (
		<main>
			<input type="search" placeholder="Search" onChange={(event) => change({ q: event.target.value || null })} />
			{reloading ? (
				<p>Loading…</p>
			) : (
				<ul>
					{rows.map((name) => (
						<li key={name}>{name}</li>
					))}
				</ul>
			)}
			{error ? <p role="alert">The next rows could not be loaded.</p> : null}
			{next ? (
				<button type="button" disabled={loading} onClick={loadMore}>
					{error ? 'Retry' : 'Load more'}
				</button>
			) : null}
		</main>
	);
}
```

The loader answers `?after=<cursor>` with the next page. A loader that throws on a cursor request lands on the route's `ErrorBoundary`; wrap the read in `orFailed(after, run)` to keep the rows and offer a retry instead:

```ts
import { orFailed } from '@softistx/alxia-react-router/lists';

export function loader({ request }: Route.LoaderArgs) {
	const url = new URL(request.url);
	// no ?after: a failure throws (ErrorBoundary); with ?after: it answers { failed: true }
	return orFailed(url.searchParams.get('after'), () => listUsers(url.searchParams));
}
```

Numbered pages (`?page=3`) over a GraphQL connection paged by cursor: `connectionPage` walks the cursors on the server, keeps `first` under the API's cap and gives the last page when the address asks for one past it:

```ts
import { connectionPage } from '@softistx/alxia-react-router/lists';

export async function loader({ request }: Route.LoaderArgs) {
	const asked = Number(new URL(request.url).searchParams.get('page') ?? 1);
	const wanted = Number.isInteger(asked) && asked >= 1 ? asked : 1;
	const { rows, total, page, pageCount } = await connectionPage(wanted, 20, async (first, after) => {
		const { users } = await api.users({ first, after });
		return { rows: users.nodes, connection: users }; // connection: { totalCount, pageInfo: { hasNextPage, endCursor } }
	}, { maxFirst: 100 });
	return { users: rows, total, page, pageCount };
}
```

`usePagedRows` reads `{ failed: true }` as a page without rows, so it sets `error` and keeps the rows. See [troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md). See the
[lists guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/lists.md).

A loader that only needs a connection's rows reads them with `nodesOf`: the nodes of `edges { node }` in order, `[]` when the connection is `null` (a refused or missing read):

```ts
import { nodesOf } from '@softistx/alxia-react-router/lists';

export async function loader() {
	const { items } = await api.items({ first: 50 }); // { edges: { node: Item }[] } | null
	return { items: nodesOf(items) }; // Item[]
}
```

## Focus and fade on navigation

`@softistx/alxia-react-router/navigation` (`react` and `react-router` are its only imports; both hooks render on the server).

```tsx
import { useFocusOnNavigate, useRouteTransition } from '@softistx/alxia-react-router/navigation';

const headingRef = useFocusOnNavigate(); // <h1 ref={headingRef}>
const { pathname, transitioning } = useRouteTransition(); // <div key={pathname} className={transitioning ? 'fade-in' : undefined}>
```

See the
[navigation guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/navigation.md).

## The consent screen of an OAuth server

`@softistx/alxia-react-router/oauth` (the server side, `react-router` its only package import) and `@softistx/alxia-react-router/oauth/react`
(the hook, `react` and `react-router`) hold the decision logic of the screen where a viewer allows or denies an OAuth
client, over the GraphQL of `@softistx/janus-oauth/graphql`. You pass the three calls as functions; the card and its words stay yours.

```tsx
// app/routes/oauth/consent.tsx
import { alxiaOf } from '@softistx/alxia-react-router';
import { consentShouldRevalidate, oauthConsent } from '@softistx/alxia-react-router/oauth';
import { useConsent } from '@softistx/alxia-react-router/oauth/react';
import type { Route } from './+types/consent';

const consent = oauthConsent({
	json, // your jsonActions()
	errors, // your createApiErrors(...)
	viewer: (request) => requireViewer(request), // throws a redirect to sign in, back to this address
	caller: (request) => sessionCaller(request),
	find: async (id, caller) => (await execute(OAuthRequestQuery, { id }, caller)).oauthRequest,
	approve: async ({ id, scopes }, caller) =>
		(await execute(ApproveOAuthRequestMutation, { id, scopes }, caller)).approveOAuthRequest,
	deny: async ({ id }, caller) => (await execute(DenyOAuthRequestMutation, { id }, caller)).denyOAuthRequest,
});

export const loader = ({ request }: Route.LoaderArgs) => consent.loader(request); // { pending, viewer, choices }, no-store
export const action = ({ context, request }: Route.ActionArgs) => consent.action(request, alxiaOf(context).language);
export const shouldRevalidate = consentShouldRevalidate;

export default function Consent({ loaderData }: Route.ComponentProps) {
	const { pending: request } = loaderData;
	if (!request) return <p>This request has expired.</p>;
	const { approve, deny, pending, expired, error, dialogProps } = useConsent(request.id, {
		request: stepUpRequest, // the step-up channels of useStepUpReplay
		confirm: stepUpConfirm,
	});
	return (
		<>
			<button type="button" disabled={Boolean(pending)} onClick={() => approve()}>Allow</button>
			<button type="button" disabled={Boolean(pending)} onClick={deny}>Deny</button>
			{expired ? <p role="alert">This request has expired.</p> : null}
			{error ? <p role="alert">{error}</p> : null}
			<StepUpDialog {...dialogProps} />
		</>
	);
}
```

When the grant belongs to something the viewer picks (a workspace), give `choices` (the loader answers them) and
`requireBound`, and the page calls `approve({ type, id })`; `approve` of `oauthConsent` receives it as `bound`
([binding a grant](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/oauth.md#binding-the-grant-to-something-the-user-picks)).
Call `approve` from an arrow function, not as `onClick={approve}`.

A decision lands as a hard navigation to the client's callback (only `http:` and `https:` are followed); a session not
confirmed lately opens the shared step-up and the decision is posted again by itself. See the
[OAuth consent guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/oauth.md).

The account's connected apps use `oauthGrants`: `list(ctx)` answers the grants newest first with their scopes mapped, and
`revoke(ctx, id)` answers `revoked`, `already-revoked` (the API no longer knows it) or `step-up`.

```ts
import { oauthGrants } from '@softistx/alxia-react-router/oauth';

const grants = oauthGrants({
	list: async (caller) => (await execute(ConnectedAppsQuery, {}, caller)).connectedApps,
	revoke: (caller, id) => execute(RevokeConnectedAppMutation, { id }, caller),
	scopes: { 'mcp:read': { key: 'read', access: 'read' } }, // a listed scope's `key` is typed 'read', no cast
});
const apps = await grants.list(caller); // newest first
const { status } = await grants.revoke(caller, apps[0].id); // 'revoked' | 'already-revoked' | 'step-up'
```

## A user's API keys

`@softistx/alxia-react-router/api-keys` (`react-router` is its only import) lists a user's API keys, creates one behind a step-up and
revokes one. A creation answers the secret once, `no-store`; a revocation of a key the API no longer knows counts as done.

```ts
// app/routes/account/keys.tsx
import { alxiaOf } from '@softistx/alxia-react-router';
import { apiKeys } from '@softistx/alxia-react-router/api-keys';
import { jsonActions } from '@softistx/alxia-react-router/errors';
import type { Route } from './+types/keys';

const keys = apiKeys({
	errors, // your createApiErrors(...)
	list: async (caller) => (await execute(ApiKeysQuery, {}, caller)).apiKeys,
	create: async (caller, input: { name: string }) =>
		(await execute(CreateApiKeyMutation, { input }, caller)).createApiKey, // { secret, apiKey }
	revoke: (caller, id) => execute(RevokeApiKeyMutation, { id }, caller),
});
const { readJson } = jsonActions(); // the same-site check, then the JSON body

export const loader = async ({ request }: Route.LoaderArgs) => ({ keys: await keys.list(sessionCaller(request)) }); // newest first
export const action = async ({ context, request }: Route.ActionArgs) =>
	keys.create(sessionCaller(request), (await readJson(request)) as { name: string }, alxiaOf(context).language);
```

The page replays a refused creation with `useStepUpReplay` and shows the secret from its fetcher, once. See the
[API keys guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/api-keys.md).

## A relying party of an external OpenID Connect issuer

`@softistx/alxia-react-router/oidc` signs users in with an issuer you do not own (Keycloak, Authentik, Google, Entra): authorization
code with PKCE (S256), state and nonce in a short-lived `__Host-` flow cookie per sign-in (three at most, so two tabs do not break each other), cached discovery, the code exchange
(`client_secret_basic` for a confidential client), the id token validated against the issuer's JWKS (`iss`, `aud`, `exp`,
`nonce`, signature; `jose` is an optional peer: `bun add jose`), a sealed `__Host-` token cookie, a single-flight refresh
and RP-initiated logout.

```ts
// app/oidc.server.ts
import { oidcClient } from '@softistx/alxia-react-router/oidc';

export const oidc = oidcClient({
	issuer: 'https://id.example.com',
	clientId: 'my-app',
	clientSecret: process.env.OIDC_CLIENT_SECRET,
	redirectUri: 'https://app.example.com/auth/callback',
	scopes: ['profile', 'email', 'offline_access'],
	secret: process.env.SESSION_SECRET!,
	name: 'my-app_oidc',
	secure: !import.meta.env.DEV,
	postLogoutRedirectUri: 'https://app.example.com/',
});

// sign-in route:    export const loader = ({ request }) => oidc.signIn(request);
// callback route:   export const loader = ({ request }) => oidc.callback(request); // throws OidcError
// protected loader: const { claims, accessToken, headers } = await oidc.requireOidcUser(request);
// sign-out action:  export const action = ({ request }) => oidc.logout(request);
```

An issuer that requires pushed authorization requests (RFC 9126) is handled by the default `par: 'auto'`
(`'always'` and `'never'` force it); `dpop: {}` (or `{ alg: 'EdDSA' }`) binds the tokens to a per-session key (RFC 9449):
`token_type: DPoP` answers get a proof at `/token` with the `use_dpop_nonce` retry, and `user.dpop.fetch(url)` calls an API
with `Authorization: DPoP` and a proof for it.

`revokeOnLogout: true` makes `logout` also revoke the refresh and access tokens at the issuer's `revocation_endpoint`
(RFC 7009, same client authentication and DPoP proof as the token endpoint); a failure never blocks the sign-out and goes
to `onRevokeError(error)`, and a stalled endpoint is aborted after `revokeTimeoutMs` (3000 ms, a positive finite number or `oidcClient` throws a `TypeError`):

```ts
const oidc = oidcClient({ /* … */ revokeOnLogout: true, onRevokeError: (e) => console.warn(e.code) });
export const action = ({ request }: { request: Request }) => oidc.logout(request); // revokes, clears, redirects
```

`sessionLimit` counts the refreshes and revocations of each copy of a session, by a hash of the token presented, so that a
replayed copy of a cookie cannot spend your budget at the issuer: a refused refresh is a transient `rate-limited` error that keeps the session, a refused sign-out still
signs out and only skips the revocation ([guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/oidc.md#a-limit-per-session)).

`requireOidcUser` redirects to `/sign-in?next=…` (a path of this site only) when there is no session; pass its `headers`
with your answer, they carry the refreshed cookie. When the issuer cannot answer a refresh and the access token has
ended, it throws an `OidcError` with `transient: true` and keeps the cookie: answer 503. Each call to the issuer is
given `issuerTimeoutMs` (10000 ms). See the
[OIDC guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/oidc.md).

### Less glue: `oidcFromEnv`, the route helpers and `dpopFetch`

A whole BFF in a few lines (`jose` installed, secrets in files, `OIDC_*` variables):

```ts
// app/oidc.server.ts
import { oidcClient, oidcFromEnv } from '@softistx/alxia-react-router/oidc';

// OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET_FILE, OIDC_REDIRECT_URI, OIDC_SESSION_SECRET_FILE
// (and OIDC_COOKIE_NAME, OIDC_POST_LOGOUT_REDIRECT_URI): one `OidcEnvError` lists every problem at start-up
export const oidc = oidcClient({
	...(await oidcFromEnv()),
	secure: !import.meta.env.DEV,
	scopes: ['profile', 'offline_access'],
	par: 'auto',
	dpop: {},
});
```

```ts
// app/routes/sign-in.ts
import { signInRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';

const route = signInRoute(oidc);
export const loader = route.loader;
```

```ts
// app/routes/auth.callback.ts
import { callbackRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';

const route = callbackRoute(oidc, { errorPath: '/sign-in/failed' });
export const loader = route.loader;
```

```ts
// app/routes/sign-out.ts
import { signOutRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';

const route = signOutRoute(oidc);
export const action = route.action;
export const loader = route.loader;
```

```ts
// a loader that calls an API as the user
import { data, type LoaderFunctionArgs } from 'react-router';
import { dpopFetch } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';

export async function loader({ request }: LoaderFunctionArgs) {
	const user = await oidc.requireOidcUser(request);
	const api = dpopFetch(oidc, user);
	const orders = await (await api('https://api.example.com/orders?page=2')).json();
	return data({ orders }, { headers: user.headers });
}
```

`signOutRoute` goes to the issuer's `end_session_endpoint` (with `id_token_hint` and `post_logout_redirect_uri`) when discovery
announces one, else ends the local session only. See the
[OIDC guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/oidc.md#less-glue).

### Signing in with Clavix: `clavixRoutes`

`@softistx/alxia-react-router/clavix` (over `/oidc`; `react-router` and `jose` only) is the whole BFF side of a sign-in with Clavix: PAR, DPoP, the sign-in, callback and sign-out routes, provider-only by default (no page with a lone button), the refusal notices with a support reference, the `next` of a sign-out carried back to the sign-in page, and the relays for `/media` (the `/media` subpath) and `/live`. Env is read at start-up and a bad one throws one `OidcEnvError`.

```ts no-check
// app/clavix.server.ts
import { clavixRoutes } from '@softistx/alxia-react-router/clavix';

export const clavix = clavixRoutes({
	secure: !import.meta.env.DEV,
	api: { publicUrl: 'https://api.example.com', internalUrl: 'http://api:3000' },
	appOrigin: () => 'https://app.example.com',
});
// routes: clavix.routes.start, clavix.routes.callback, clavix.routes.signOut,
// `clavix.landing(request)` in the sign-in loader, `clavix.viewer(request, viewerOf)` for the user
```

Mount the root middleware once. Without it, a refresh's rotated cookie is lost on every route that forgets it, and the user is signed out after about one access-token lifetime:

```ts no-check
// app/root.tsx
import { clavix } from './clavix.server';

export const middleware = [clavix.middleware];
```

Calls to Clavix all come from your server's address: `signInLimit` counts the start and callback routes by the visitor's ([guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/clavix.md#a-limit-per-visitor-address)), and `sessionLimit` the refreshes and sign-out revocations of each copy of a session ([guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/clavix.md#a-limit-per-session)).

Step-up: ask Clavix for a stronger sign-in with `?step-up=1`, and link a refusal to `clavixStepUpUrl(next)`. In a component, import it from `@softistx/alxia-react-router/session/model`, which pulls in no server code (`/clavix` is a server entry).

```ts
clavixRoutes({ /* … */ stepUp: { acrValues: ['urn:clavix:acr:mfa', 'phr'] } });
```

See [the step-up section of the guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/clavix.md#asking-for-a-stronger-sign-in-step-up).

The React side is `@softistx/alxia-react-router/clavix/react`, on `@softistx/material` (3.357.0 or later, an optional peer): `ClavixNoticeAlert` draws the sign-in page's notice from `landing`'s data, and `ManagedIdentityCard` the account page's read-only identity with a « Manage in Clavix » action (`clavixAccountUrl(issuer)` is `<issuer>/account`, or `null` for an invalid or non-http(s) issuer; the optional `href` prop replaces it when given: `undefined` keeps the default, `null`, an empty string or a non-http(s) value leaves out the action; `emailVerified={false}` badges an unconfirmed e-mail and `rows={['password', 'deletion']}` adds read-only « managed in Clavix » rows). The notice's reference copy button is named from `messages.copyReference` (en/fr); pass `clavixNoticeReferenceOf(notice)` to `AuthCard` only when you do not render `ClavixNoticeAlert`.

```tsx
// file: app/routes/sign-in.tsx
import { clavixMessages } from '@softistx/alxia-react-router/clavix';
import {
	ClavixNoticeAlert,
	ManagedIdentityCard,
} from '@softistx/alxia-react-router/clavix/react';

// sign-in route, from `clavix.landing(request)`
<ClavixNoticeAlert notice={notice} endSessionUrl={endSessionUrl} messages={clavixMessages.en} />;

// account route
<ManagedIdentityCard name={user.name} email={user.email} picture={user.picture} issuer={process.env.CLAVIX_ISSUER} href={securityUrl} />; // href optional, default clavixAccountUrl(issuer)
```

See the [Clavix guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/clavix.md).

## Traps

- **A context key made in `app/` reaches the loaders only through the
  plugin**, which builds the server with the routes. A server of your own,
  without the plugin, holds another copy of the key: read alxia's context
  with `alxiaOf`. [More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#error-no-value-found-for-context)
- **Bun's user agent is a bot to `isbot`**, so a test client gets the
  finished page, never a stream. Send a browser's `user-agent`. [More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#a-streamed-page-arrives-in-one-piece)
- **An index route's action is `POST /?index`**; `POST /` gets React
  Router's 405. [More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#you-made-a-post-request-to--but-did-not-provide-an-action-for-route-root-so-there-is-no-way-to-handle-the-request)
- **`@softistx/alxia-secure-headers`' default policy blocks the page's scripts**
  and forms: give the pages a policy of their own, with `nonce: true` and
  `nonceOf` in `entry.server.tsx` rather than `'unsafe-inline'`. [More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#refused-to-execute-inline-script-because-it-violates-the-following-content-security-policy-directive-default-src-none)
- **Under `react-router dev`, `page()` is not served**, and an HTTP
  request's `ctx.server` is the loopback server the sockets are relayed to:
  its `publish` reaches them, its `url` and `requestIP` are not Vite's. [More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#a-page-is-not-served-under-react-router-dev)
- **An alxia route whose path covers a page takes it**, wherever it is
  declared: `GET /:slug` answers `/about`. Keep alxia's routes under
  `/api`. [More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#a-page-answers-alxias-json-404-or-405-instead-of-rendering)

## API

| export | |
| --- | --- |
| `createServer(options?)`, `ServerHealth` | the server of `app/server.ts`. `health` (a path or `{ path, check, timeout }`: a liveness probe declared first, in text), `beforeAll`, `configure`, `getLoadContext`, `ip` (`alxia({ ip })`'s, `forwardedIp(…)` from `@softistx/alxia`: the client address only, `request.url` untouched), `proxy` (`alxia({ proxy })`'s, `trustProxy(…)` from `@softistx/alxia`), `build`, `mode`, `client`, `precompressed`, `listen`, `onListen` |
| `ServerOptions<Before, App>` | its options |
| `ReactRouterServer<App>` | what it returns: `create(wiring)` makes the app, `start(app)` listens |
| `ServerWiring` | what `create` takes: `build`, `mode`, `client` |
| `FreshApp` | the app `beforeAll`, or `configure` without it, receives |
| `alxiaOf<App>(context)` | what alxia's middlewares built, in a loader, an action or a middleware. Typed by the registered server, by the type argument (a server or an app), or as `BaseContext`. Its `server` is the `Bun.Server` serving the request |
| `context.alxia` | the same object, on React Router's `RouterContextProvider` (this package augments its type, as `alxiaOf(context)` with no type argument): typed with `LoaderFunctionArgs` and `ActionFunctionArgs` from `react-router`, not yet with the generated `Route.LoaderArgs`: use `withAlxia` there |
| `withAlxia(fn)` | a loader, an action or a middleware given `alxia`, the alxia context, beside React Router's arguments: annotate `Route.LoaderArgs & AlxiaArgs`. Returns a function of the arguments alone, with `fn`'s return type |
| `AlxiaArgs<App>` | what `withAlxia` adds: `{ alxia }`, typed by `Register`, or by the server it names |
| `AlxiaContextOf<App>` | what `alxiaOf<App>(context)` returns: the app's context and the catch-all's `route` |
| `ProviderLike` | what `alxiaOf` and `nonceOf` take: any React Router context provider's `get`, the generated route types' included |
| `Register` | the interface to augment with `server: typeof server` |
| `RegisteredApp` | the app `alxiaOf` reads with no type argument: the registered server's, else the one `@softistx/alxia`'s `Register` names, else a fresh app |
| `RegisteredOf<R, Core?>` | the app a `Register`-shaped interface names: its server's, `InvalidRegister`, or with no server `Core`, by default core's `RegisteredBase` |
| `InvalidRegister` | what a `Register` naming neither a server nor an app reads as: every key of the app's own a compile error |
| `AppOf<Server>` | the app a server makes |
| `alxiaContext` | the React Router context key `alxiaOf` and `context.alxia` read, set on every request |
| `nonceOf(context)` | the request's CSP nonce, for `entry.server.tsx`: the context's `nonce` when a middleware set one, such as `pageHeaders` or `secureHeaders({ nonce: true })`, else `undefined` |
| `reactRouter(app, options)` | the catch-all and the client's files, for a server of your own. `build`, `mode`, `getLoadContext`, `client`, `precompressed` |
| `ReactRouterOptions<Ctx>` | its options |
| `isPrefetch(request)` | whether the browser asked ahead of a click (`Sec-Purpose`; the legacy `Purpose` on a `.data` request only): for a loader whose `GET` has a side effect |
| `prefetchCache()` | the middleware that lets the click reuse a prefetched `.data` answer (`private, max-age=5`, `Vary: Cookie, Referer`), mounted by `createServer()`; [More](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/link.md#the-answer-the-click-reuses) |
| `isReactRouterRoute(route)` | whether this package declared a route, for `matchesSpec`'s `exclude` |

From `@softistx/alxia-react-router/vite`:

| export | |
| --- | --- |
| `alxia(options?)` | the Vite plugin, for `react-router dev`, `react-router build` and `vite preview`, building the server for Bun. `entry` is the server file: `app/server.ts` by default, or the default server when there is none. `worker` is the service worker built after `react-router build`: `app/service-worker.ts` by default when it exists, a file, `AlxiaWorkerOptions`, or `false`. `precompress` writes the `.br` and `.gz` copies of the client build: on by default, `false`, or `PrecompressOptions` (`minSize`). `allowedHosts` adds hostnames to Vite's `server.allowedHosts` and `preview.allowedHosts` (also `DEV_ALLOWED_HOSTS`, comma-separated); see [Dev tunnels](#dev-tunnels-and-other-hostnames) |
| `AlxiaOptions`, `AlxiaWorkerOptions`, `PrecompressOptions` | its options, the worker's (`buildWorker()`'s but `root`, `client` and `file`, which is optional) |

From `@softistx/alxia-react-router/pwa`:

| export | |
| --- | --- |
| `defineWorkerContract(options)` | the contract of one app's worker from its `cachePrefix` (required), with `cacheVersion` (`v1`), `serviceWorkerUrl` and `offlineUrl`: its `cacheNames`, `obsoleteCaches(names)` and `clearableCaches(names)`. Throws on an empty prefix or one ending with `-`, and on an empty `cacheVersion` or one with a `-` |
| `WorkerContract`, `WorkerContractOptions`, `CacheNames` | its types |
| `SERVICE_WORKER_URL`, `OFFLINE_URL`, `SKIP_WAITING` | `/service-worker.js`, `/offline.html` and the message that applies an update |
| `cachingFor(request, origin, options?)` | `navigation`, `immutable`, `static` or `none` for a request. `options`: `never(path)`, `immutable(path)` (everything under `/assets/` by default), `serviceWorkerUrl`, `contract` (whose `serviceWorkerUrl` is never cached), `manifestPath` |
| `Caching`, `RequestFacts`, `CachingOptions` | its types |
| `isStorable(response)` | whether a response may be stored: a full, same-origin, `public` 200 of a script, style, font or image, not varying on who asks |
| `parseBrowserManifest(source)` | React Router's browser manifest, read from `build/client/assets/manifest-*.js` |
| `precacheList(manifest, routes?)` | the hashed scripts and stylesheets the routes need (the app shell by default, or the `routes` kept: `'all'`, `'root'`, a RegExp or a predicate over route ids), as Workbox precache entries |
| `assetPrecache(files, include, base?)` | the entries of the files in `build/client/assets` that a regex of yours matches, such as fonts |
| `BrowserManifest`, `PrecacheEntry`, `PrecacheRoutes` | their types |
| `fontPrecachePattern(families)` | the `precacheAssets` regex for `<family>-<8 hash chars>.woff2` files, from the file-name stems you keep offline (`['inter-latin', 'display-latin-wght-normal']`); a stem matches whole, regex characters are escaped, throws on an empty list |
| `themeColorHex(token)`, `themeColors(tokens)` | a theme colour token (`#rgb`, `#rrggbb` or `oklch(L C H)`) as the `#rrggbb` a manifest `themeColor` and a `theme-color` meta need; `themeColors` converts a record of tokens and keeps its keys |
| `clearAppCaches(contract)` | deletes the caches the worker filled but the offline page; for sign-out. Does nothing without Cache Storage |
| `registerServiceWorker(container, onWaiting, options?)` | registers the worker (`url`, `scope` options) and calls `onWaiting(worker, apply)` for each new version waiting behind a controller; checks for an update when the tab shows again. `apply` activates the worker and reloads once |
| `watchForUpdates(registration, container, onWaiting)`, `createUpdater(container, reload?)`, `afterLoad(run)` | its parts: offering waiting workers, the one update path of a page, and running once the page has loaded |
| `ApplyUpdate`, `RegisterOptions`, `ServiceWorkerContainerLike` | their types |
| `createUpdateNotice(storage, key?)` | the update notice's store (`offer`, `current`, `subscribe`, as `useSyncExternalStore` takes it): "Later" dismisses the version on offer only; a newer version, or a resume 30 minutes later, shows it again. `storage` and `key` are deprecated and ignored; the third argument takes `{ now, target, resumeAfterMs }` |
| `UpdateNotice`, `UpdateNoticeStore`, `NoticeStorage` | its types. `NoticeStorage` is any object with `getItem(key)` and `setItem(key, value)` |
| `sessionStore`, `UPDATE_LATER_KEY` | deprecated: `sessionStorage` or nothing, and the former key, `alxia.update-later` (no longer written) |
| `MANIFEST_PATH`, `MANIFEST_HEADERS` | `/manifest.webmanifest`, and the headers to serve it with: cacheable for an hour, varying on `Accept-Language`, a policy that loads nothing |
| `webAppManifest(options)` | the web app manifest's JSON from the app's `name`, `description`, `lang`, `themeColor`, `backgroundColor` and the optional rest; `id`, `start_url` and `scope` are `/` in every language |
| `WebAppManifest`, `WebAppManifestOptions`, `ManifestIcon` | its types |
| `MINIMAL_2023_ICONS` | the four icons `@vite-pwa/assets-generator`'s `minimal2023Preset` writes |
| `manifestHref(language, path?)` | the manifest's URL for a page: `/manifest.webmanifest?lang=fr` |
| `manifestLanguage(url, supported, fallback)` | `?lang=` when it is one of `supported`, else `fallback` |

From `@softistx/alxia-react-router/pwa/react` (`react`, an optional peer, is its only package import):

| export | |
| --- | --- |
| `useOnline()` | whether the browser says it is online; online on the server and while hydrating |
| `useServiceWorker(options)` | registers the worker after `load` when `options.enabled` (required; the app passes `import.meta.env.PROD`), in a browser that has one. `url`, `scope`, `notice` (where a waiting version is offered), `onError` (registering failed; dropped by default) |
| `ServiceWorkerOptions` | its options |
| `useUpdateNotice(notice?)` | the `{ reload, later }` to show while a new version waits and "Later" was not asked, else `undefined`; always `undefined` on the server |
| `updateNotice` | the page's one `UpdateNoticeStore`, which `useServiceWorker` offers and `useUpdateNotice` reads by default |
| `usePushSubscription()` | Web Push from the page: `status`, `supported`, `permission`, `installedPwa`, `subscription`, `applicationServerKey` (the key that subscription was made with), `subscribe(vapidPublicKey)` (asks permission only inside the call; resolves the subscription's `toJSON()`) and `unsubscribe()` (resolves the endpoint); never prompts on mount |
| `usePushStatus()`, `derivePushStatus(facts)`, `PushStatus`, `PushFacts`, `PushPermission` | the status alone: `available`, `asking`, `granted`, `denied`, `install-required` or `unsupported`, for an opt-in card's `status` prop |
| `compareVapidKeys(applicationServerKey, vapidPublicKey)`, `VapidKeyMatch` | `'same'`, `'other'` or `'unknown'`: whether the subscription was made with the server's VAPID key, whatever the padding or base64 alphabet |
| `PushSubscriptionState`, `PushSubscriptionJson`, `urlBase64ToBytes(key)` | the hook's return type, the `toJSON()` shape `subscribe()` resolves, and the base64url VAPID key decoder |

From `@softistx/alxia-react-router/pwa/server` (`@softistx/alxia` is its only package import):

| export | |
| --- | --- |
| `noCache` | a middleware: the response it wraps gets `Cache-Control: no-cache` and the worker's policy. For `use(SERVICE_WORKER_URL, noCache)` in `beforeAll` |
| `revalidated(response, policy?)` | a response with those two headers set, on a copy when its headers are immutable; `policy` is `WORKER_POLICY` by default |
| `WORKER_POLICY` | `default-src 'none'; connect-src 'self'`: the worker runs no other script and fetches this site only |

From `@softistx/alxia-react-router/twa` (`@softistx/alxia` is its only package import):

| export | |
| --- | --- |
| `assetLinks(config \| undefined)` | a middleware for `use(ASSET_LINKS_PATH, …)` in `beforeAll`: serves the Digital Asset Links as JSON with a cache header (GET and HEAD). The config is validated when it is made; `undefined` serves nothing (404) |
| `ASSET_LINKS_PATH` | `/.well-known/assetlinks.json` |
| `assetLinksDocument(config)`, `assetLinksResponse(config, method?)` | the validated document, and its `Response` for an app that serves the path its own way |
| `twaManifest(options)` | pure: Bubblewrap's `twa-manifest.json` object from the app's web manifest (name, short name, colours, the 512 `any` and `maskable` icons, start URL, scope, display), the `packageId`, `host`, version name and code, the signing key's path and alias, and up to four `shortcuts`. Icon and shortcut URLs are absolute on `host`. Throws `TwaManifestError` |
| `TwaManifestOptions`, `TwaWebManifest`, `TwaWebIcon`, `TwaShortcut`, `TwaManifestJson`, `TwaManifestError`, `TWA_MANIFEST_FILE` | the generator's input (`manifest`, `packageId`, `host`, `appVersionName`, `appVersionCode`, `signingKey`, `shortcuts?`, `enableNotifications?`, `themeColorDark?`), the web manifest fields it reads, a shortcut, Bubblewrap's JSON, the error, and `twa-manifest.json` |
| `AssetLinksConfig`, `AssetLinks`, `FINGERPRINT_PATTERN`, `AssetLinksError` | the config (`packageName`, `fingerprints`, `cacheControl?`), the document's type, the fingerprint shape (32 colon-separated uppercase hex bytes) and the error thrown for a bad value |

From `@softistx/alxia-react-router/pwa/worker` (the six `workbox-*` packages, optional peers, are its only package imports):

| export | |
| --- | --- |
| `startWorker(options)` | the worker's strategies: the precache route, `NetworkOnly` for a page load with the precached offline page as its fallback, `CacheFirst` for hashed bundles, `StaleWhileRevalidate` for other static files (both storing only what `isStorable` accepts), the obsolete caches swept on `activate`, and `SKIP_WAITING` applied |
| `WorkerOptions` | `contract` (required), `caching`, `assets`, `static`, `navigationPreload`, `precache`, `push` |
| `handlePush(event, options?)`, `handleNotificationClick(event)` | the push helpers `startWorker({ push: true })` registers: show a `{ title, body?, url?, tag? }` payload (a generic title when there is none), and on click focus or open a same-origin `url`, refusing a cross-origin one ([guide](docs/guide/pwa.md#push-notifications)) |
| `injectedPrecache()` | the precache list the build wrote into the worker, or `undefined`; filter it and pass the result as `WorkerOptions.precache` |
| `ExpirationOptions` | `{ maxEntries?, maxAgeSeconds? }` |

From `@softistx/alxia-react-router/pwa/build` (Bun; Node's built-ins its only imports):

| export | |
| --- | --- |
| `buildWorker(options)` | bundles the worker into `build/client/service-worker.js` with its precache list (the offline page by its content, the app shell's code, `precacheFiles`, `precacheAssets`; 4 MiB cap), after `react-router build` |
| `BuildWorkerOptions` | `file` (required), `root`, `client`, `contract`, `offline`, `precacheRoutes`, `precacheFiles`, `maxPrecacheBytes`, `precacheAssets`, `minify` |
| `WorkerBuild` | `{ file, precache, precacheBytes, bytes }` |

From `@softistx/alxia-react-router/errors` (`react-router` and `react` are its only package imports, `react` since `react-router` requires it as a peer, and never `@softistx/alxia`; it reaches `/fetcher`'s `use-fetcher-promise` files alone, for `useJsonFetcher`'s `post`):

| export | |
| --- | --- |
| `isApiErrorLike(error)` | whether `error` is an `@softistx/graphql-client` `ApiError`, like the client's `isApiError`, plus a numeric `status`, which `ApiErrorLike` promises; it holds across two copies of the client |
| `isStaleVersion(error)` | whether `error` is an API's refusal of an out-of-date update: an `ApiErrorLike` with status 409 whose `code` ends with `.errors.stale-version`; false for any other value |
| `ApiErrorLike`, `ApiErrorEntryLike`, `ApiErrorExtensionsLike`, `ApiErrorParamsLike`, `ApiFieldErrorLike` | the shape of the refusal: `errors`, `code`, `status`, `requestId?`, and each error's `path?` and `extensions` (`code`, `params`, `fields`, `field`, `minutes`, `retryAfter`) |
| `waitMinutes(extensions)` | the minutes of a throttle's wait: `minutes` (at least one), else `retryAfter` rounded up |
| `retryAfterOf(error)` | the seconds a 429 asks to wait, for a countdown on your own forms: `retryAfter` of the first error's `params`, else of its `extensions`; a finite number from 0 or a decimal string, rounded up, held at a day (86 400); `undefined` when none is usable |
| `attemptsLeftOf(error)` | the tries a refused code leaves, as `@softistx/janus` counts them: `extensions.attemptsLeft` of the first error, else `params.attemptsLeft`; `undefined` when it is not a whole number from 0 up, or when the refusal is throttled (a rate limit spends no try) |
| `isThrottledReason(error)` | whether the first error's `extensions.reason` (else `params.reason`) is `'throttled'`: a rate limit that asks to wait, whatever its code; use it in a `refused` callback to skip any tries-left logic |
| `REQUEST_ID_HEADER`, `requestIdOf(response)` | `x-request-id`, and the id a response carries, if the API sent one |
| `nextOf(url)` | the path and search of the page a request is for, without React Router's `.data`, `/_.data`, `_routes` and empty `index`; it never starts with two slashes, but an app still validates `next` before redirecting to it |
| `FormErrors` | what a form action answers when the API refused the input: `fieldErrors` by field and a `formError` (`undefined` when every message sits under a field), already translated; `submitForm` answers it |
| `routeError(error, { statuses? }?)`, `RouteErrorOptions` | what a loader throws for the API's error: an `ApiError` (or a REST `ProblemError`, which has no `code`) of 401, 403, 404 or 503, or such a `Response` carrying a request id, becomes a route error of that status with the `code`, `message` and `requestId`; any other `ApiError` with an id becomes a 500 carrying the id; anything else is returned as it is |
| `problemError(reply, { requestId? }?)`, `ProblemError`, `isProblemErrorLike`, `ProblemErrorLike`, `ProblemReply`, `ProblemErrorOptions` | the typed error (`status`, `title`, `detail`, `type`, `instance`) of a REST API's RFC 9457 problem reply built from `{ status, data }`, `Error <status>` on a non-problem body; `routeError` and `apiCallFailure` recognise it like an `ApiError` |
| `errorRequestId(error)`, `RouteErrorData` | the support reference an error page shows: the `requestId` a route error carries, else `undefined`; `RouteErrorData` is the data `routeError` carries (`code?`, `message?`, `requestId?`) |
| `isRouteRefusal(value)`, `routeRefusalStatus(value)`, `RouteRefusal`, `DataRefusal` | the test for a caught React Router `data(body, { status })` value or `Response` (what `oauthConsent`'s action throws), and its status |
| `createApiMessages({ format })`, `ApiMessages`, `ApiMessagesOptions` | the catalogue store of an app, an instance (`set`, `add`, `clear` (for tests), `messageOf`, `format`, `apiMessage(code, values, language)`); `format` is the app's ICU formatter, such as `@nxgt/material`'s `formatMessage` |
| `CatalogueMessage`, `CatalogueMessages`, `ParamKind`, `MessageFormat`, `MessageValues` | one API message with the kind of each argument (`TEXT`, `NUMBER`, `DATE`, `PLURAL`, `SELECT`), a language's messages by code, and the formatter's type |
| `apiCodeResolver(messages, { translate, language, codeOf?, isApiCode? })`, `ApiCodeResolver`, `ApiCodeResolverOptions`, `CodeIssueLike` | the `{ translate, codeOf }` a form's `useCodeResolver(schema, resolver)` takes: a check's API code is worded as the API words it, any other key by the app's translator; `CodeIssueLike` is the issue a custom `codeOf` receives |
| `ApiMessagesProvider({ messages, value, children })`, `ApiMessagesProviderProps` | `messages` is the store and `value` the root loader's data; fills the store in the browser from the root's data before the children render; a server render writes nothing. A function with no JSX, so no React import |
| `createApiErrors({ messages, unavailable, refused?, byCode?, reword?, isApiCode? })`, `ApiErrors`, `ApiErrorsOptions`, `FetcherResultOptions` | what a page says of a refusal, in a language: `apiErrorMessage(error, language)` (the catalogue's text of the code, else the API's message; `refused` replaces it for an error with no API code and `byCode` words given codes, such as a query's limits; `reword(text, error, { code, values, language })` words a family of codes once, on the final text of the catalogue, the API or `byCode`, returning `undefined` to keep it), `fieldErrors(error, language)` by input path, `translateCode(code, fallback, language, values?)`, `unavailableMessage(language)` and `apiRefusal(error, language)`; for an action, `fetcherResult(language, about, run, options?)` (`{ ok: true, …about, …value }`, or `{ ok: false, …about, error }` with the refusal's status; `options` is `FetcherResultOptions`: the `route` options plus `reword(error: ApiErrorLike)`, called for an API's own refusal only: the message of this call, or `undefined` to keep the worded one), `fetcherRefusal(error, language, route?)` (the refusal, or the thrown route error) and `submitForm(language, run, fieldOf, route?)` (`{ ok: true, value }`, or a `FormErrors` with the refusal's status); `formRefusal(error, language, fieldOf, route?)` (`{ error, fieldErrors, status }` for a fetcher form: each field issue under the form field `fieldOf` names, `error` empty when every issue found its field); `route` is the `RouteErrorOptions` of the `routeError` they throw through |
| `apiCallFailure(error, { api, operation?, requestId?, signal?, passedThrough?, log? })`, `CallFailureOptions` | what a failed call to the API becomes, for a loader or an action to throw, logged with the request id (an `ApiError` without a code with its path and GraphQL's schema message, never another): an `ApiError` as it is (with `requestId`), a `Response` of its own status for a 401, 403 or 404 without a GraphQL body, a 503 `Response` with no body for an unreachable, slow, garbled or aborted call (the reason is in the log), any other error as it is; the log lines start with `api`, and a `log` that throws never replaces the outcome. It recognises `@softistx/graphql-client`'s errors by `name`, not `instanceof` |
| `operationName(document)`, `DocumentLike` | the name of the operation a document holds, for the log (else `query`, `mutation` or `subscription`); a structural `{ definitions }`, so `graphql`'s `DocumentNode` fits |
| `createErrorCatalogue({ messages, languages, read, versions, ttlMs, clientCodes, retryMs?, firstReadWaitMs?, log? })`, `ErrorCatalogue`, `ErrorCatalogueOptions`, `CatalogueReply` | keeps the API's error catalogue in the store: `fresh(language, now?)` and `freshAll(now?)` (a cold language is awaited for `firstReadWaitMs`, 1500 by default, and read once however many requests ask; a held one is served, and its version checked in the background once per `ttlMs`, a number or a getter; only a language whose version moved is read again; a failure is retried after `retryMs`, 5000 by default), `warm()` for startup, `clientMessages()` (the `clientCodes` the browser words itself, by language, for the root's loader), and, for tests, `reset()`, `heldVersion(language)`, `settled()` and the `now` parameters. `read` and `versions` are the app's calls to its API |
| `apiErrors.refusalResponse(error, rows, { language, fallbackStatus })`, `RefusalRow`, `RefusalResponseOptions`, `RefusalResponse` | a resource route's `data({ error, message }, { status })`: the first row `[apiCode, routeCode, status]` naming the refusal's code; a 503 `Response` is `down` (503), any other `ApiError` `failed` (`fallbackStatus`), anything else is rethrown |
| `ApiRefusal` | `{ message, status }`: a failed call as a page says it; what `apiRefusal` returns for an API refusal (its status) or an unreachable API (503), else `undefined` |
| `requireSameSite(request, from?)`, `SameSiteOptions` | the same-site guard for any POST, a native form or JSON: 403 `Cross-site request refused` for `Origin: null`, a foreign `Origin` and a `Sec-Fetch-Site` of `cross-site` or `same-site`; a request with neither header goes on (as for `readJson`); headers only, the body stays unread. The reference is the request's own origin, `{ origin }` (a string or getter) or a `jsonActions()` instance |
| `jsonActions({ origin? })`, `JsonActions`, `JsonActionsOptions` | the JSON helpers of the actions, bound to the app's origin (a string, or a getter read at each request; the request's own by default): `readJson(request)` (403 `Cross-site request refused` for another origin or a cross-site fetch, 415 `Expected a JSON body`, 400 `Malformed JSON body`), `requireJsonPost(request)` (a native post goes back to its page) and `readInput(request, schema)` (the body's `input` through a Standard Schema, async allowed; 400 `The form sent an input the API would refuse`) |
| `useJsonFetcher(key?, action?)`, `JsonBody` | a fetcher that posts JSON: `{ fetcher, post(body, to?), busy }`; `to` is the action of one call, and `post` resolves with the action's answer (`await post(body)`; `undefined` when replaced, unmounted or unanswered) |
| `StandardSchemaV1` | the Standard Schema v1 type `readInput` takes, declared in `/errors` (type only, so no `@softistx/alxia`; `readInput`'s output is inferred from the schema's `~standard.types`); a Zod 4, Valibot or ArkType schema fits |

From `@softistx/alxia-react-router/session` (`react-router` and `/errors`' files are its only imports):

| export | |
| --- | --- |
| `sessionCookies({ session, challenge?, secure, sameSite?, challengePath?, challengeHostPrefix?, challengeSeconds? })`, `SessionCookies`, `SessionCookiesOptions`, `SessionCookiesWithoutChallengeOptions`, `SessionCookiesBase`, `ChallengeCookies`, `NoChallengeCookies`, `CookieSession` | the session and, when `challenge` is given, second-factor challenge cookies (without it the result is `SessionCookies<false>`, with no challenge helper on the type), `HttpOnly; SameSite=Lax` (`sameSite: 'strict' \| 'none'` changes it), `__Host-` and `__Secure-` when `secure` (required, never read from the environment; `challengeHostPrefix: true` with `challengePath: '/'` makes the challenge `__Host-` too): `commit(token, expiresAt)`, `read(request)`, `token(request)`, `present(request)` (the cookie is in the request, readable or not), `destroy()`, `refreshed(session, expiresAt)` (a `Set-Cookie` only when the expiry moved), `commitChallenge`, `challengeOf`, `destroyChallenge` (these three: with a second factor), `signInPageHeaders(deadSession)` and `names` (the cookie names as sent, prefixes included); a cookie written by an app's own code in `<expiry ms>.<token>` is read as it is |
| `signedSession({ secret, name, maxAge, secure, sameSite? })`, `SignedSession`, `SignedSessionOptions` | a stateless, tokenless session for one local operator with no Janus: an HMAC-SHA256 over `<expiresAt>.<nonce>`, `__Host-` when `secure`, `HttpOnly; Path=/`: `await commit(now?)`, `destroy()`, `await valid(request, now?)` (Web Crypto, so async; constant time, the expiry inside the signed part, `false` and never a throw on anything malformed) |
| `serializeCookie(name, value, { maxAge, path?, secure, sameSite? })`, `readCookie(request, name)`, `secondsUntil(expiresAt, now?)`, `SerializeOptions` | the bytes `sessionCookies` writes, for the cookies of your own; a name that is not an RFC 6265 token throws a `TypeError` |
| `signInFlow({ cookies, errors, json, revoke, attemptsLeft?, throttled?, paths?, clear?, unavailable?, codes?, endedParam? })`, `SignInFlow`, `SignInFlowOptions`, `SignInFlowWithoutSecondFactorOptions`, `SignInFlowBase`, `SecondFactorSteps` | the server side of the sign-in pages; `attemptsLeft` and cookies with a `challenge` go together (giving only one is a compile error, and a `TypeError` at runtime), and without them the flow is `SignInFlow<L, C, false>`, with no `readCodeInput`, `codeStep`, `codeRefusal` or `attemptsLeft`. It also exposes what it was built with (`cookies`, `errors`, `json`, `attemptsLeft`, `unavailable(language)`, `clear()`) and `guard(request)`, the check an app's own POST step runs first: `nextParam`, `signInRedirect`, `landing`, `landReplacing` (revokes the session the browser held), `signInStep` (a same-site JSON post only; an API refusal as the form's message and status, a 429 or `reason: 'throttled'` one also with `throttled: true` and `retryAfter` in seconds, an unreachable API as a 503), `readCodeInput`, `codeStep`, `codeRefusal` (with the tries left, or the wait of a `reason: 'throttled'` refusal, worded by the optional `throttled(minutes, language)`) (these four and `attemptsLeft`: with a second factor), `revokeSession`, `signOut` (JSON and same-origin only; it clears the challenge cookie too), `viewer` (`null` for a 401, `undefined` when unknown) and `requireViewer` (throws the sign-in redirect); `revoke(token, request, context)` gets the caller context (`C`, inferred from the annotation of `revoke`'s third parameter) that `signOut`, `revokeSession`, `landReplacing` and `signInStep` take as `context` |
| `SignInStepOptions`, `SignInRefusal`, `SignInOwnFields` | what `signInStep` takes beside the step; `refused` may answer `{ message, fields }`, whose `fields` join the stayed answer (never a key of `extra` or of the flow) |
| `SignInAnswer`, `SignInFormError`, `SignInStayed`, `SignInCodes` | what a step answers (`signedIn`, `secondFactor` or `other`), a form step's answer when it stays on the page (`formError`, plus optional `throttled` and `retryAfter` for a timed wait: a 429 or a throttled reason), and the `codes` option (`invalidCode`, `challengeOver`) |
| `stepUpSteps({ signIn, spent, locked? (deprecated, ignored), wording?, codes?, onSignedOut? })`, `StepUpSteps`, `StepUpStepsOptions`, `StepUpSignIn`, `StepUpCall` | a step-up for a route's action, reading the sign-in's `errors`, `json` and `attemptsLeft` (and `signInRedirect` with `onSignedOut`): `signIn` is a `signInFlow(...)` or a hand-written object with those members (`StepUpSignIn`), no cast, and `onSignedOut: 'sign-in'` without `signInRedirect` throws a `TypeError`, each step taking `{ request, language }` and refusing a post that is not a same-site JSON one: `request(run, { request, language })` answers the challenge and how it is confirmed (a throttled mail or any 429 is `error: 'throttled'` with `retryAfter`), `confirm(run, { request, language, via? (deprecated, ignored) })` answers `error: 'invalid'` with the tries left, `expired` (also with no try left and no `reason`, whatever the factor: ask for a new code) or `failed`; `request` and `confirm` answer `throttled` with `retryAfter` on any 429, and `confirm` also on `extensions.reason === 'throttled'` (the challenge and its tries stay, `locked` is always `false`); **breaking in 0.51**: see [Changed in 0.51](./docs/guide/session.md); and `isStepUpRequired(error)`; and `route(run, { request, language })`, the whole action of one resource route that any page posts `request-step-up` and `confirm-step-up` to (`run.request()`, `run.confirm({ challenge, code })`; `StepUpRun`); with `onSignedOut: 'sign-in'` it throws the sign-in redirect for a signed-out user (an `ApiError` with `codes.unauthenticated`, default `'UNAUTHENTICATED'`; from `request` also a bare 401 response, from `confirm` never), `next` being a same-site `Referer`'s page, else the route's own path, while a wrong code stays a refusal; `wording`, when it returns a string for a `codes.challengeOver` code, words an ended challenge instead of `spent` (which stays the text when the tries run out) |
| `StepUpCodes`, `StepUpStayed`, `INVALID_CODE`, `CHALLENGE_OVER`, `MAIL_THROTTLED`, `UNAUTHENTICATED`, `STEP_UP_REQUIRED`, `STEP_UP_OVER` | the `codes` option (`invalidCode`, `challengeOver`, `stepUpRequired`, `mailThrottled`, `unauthenticated`), a step's answer that stays on the page, and janus's default codes, which an app can extend |
| `authLinks({ signIn, codes?, wording?, start?, resetDone?, invalidState? })`, `AuthLinks`, `AuthLinksOptions`, `AuthLinksCodes` | the pages a mail's link opens, over the flow's cookies, errors and json: `linkArgs`, `spendToken(run, { request, language, path, states, fields? })` (a wait, `codes.mailThrottled`, stays on the page as a 429 with `throttled: true` and `retryAfter`), `answerOf`, `landByLink` (`context?`), `afterReset(request, { context? })` (clears the session, the challenge and the flow's cookies), `requestLink(run, { request, language })` (a wait, whose `codes.mailThrottled` is one code or a list of them, answers `throttled: true` and `retryAfter` when the API gives the seconds; `wording` words every refusal that is not a field's), `statePath` and `ended` |
| `handOver(response)`, `handingOver(action)` | a link route's redirects, returned or thrown, as a 200 `{ redirect: location }` (with `replace: true` for a `replace()` redirect; the cookies kept) for a `fetch` caller. `handOver(response)` on its own swaps any request without checking the header; `handingOver` swaps only a request with the `X-Alxia-Link: json` header that `postLinkArgs` sends, so a native form post keeps its redirect; the route must be a resource route (no default export) |
| `Spent`, `SpentRefusal` (`FormErrors` plus `throttled?` and `retryAfter?`), `SpendOptions`, `LinkStayed`, `RequestLinkAnswer` | their types |
| `socialRoutes({ providers, flowCookie, start, complete, cookies, linkStart?, invalidSessionCode?, paths?, errorParam?, socialParam?, missingFlowCode?, crossSiteCode? })`, `SocialRoutes`, `SocialRoutesOptions`, `SocialStart`, `SocialStartContext`, `SocialFlowKind`, `SocialCompleteInput`, `SocialOutcome`, `SocialFlowCookie`, `SocialArgs` | the loaders of a social sign-in (`start`, `callback`) and, with `linkStart`, of linking a provider to a signed-in account (`link`, a `linked` outcome landing on `returnTo`, else the kept `?next` when not `/`, else `paths.linked`, with `?social=linked`, `complete` told the `kind`; `link` refuses a request whose `Sec-Fetch-Site` is `cross-site` or `same-site` and lands on the link landing with `?error=social_cross_site`, `crossSiteCode` renaming it) over the app's own `socialSignInStart` and `socialSignInComplete` calls: an `HttpOnly; SameSite=Lax; Path=/auth` flow cookie for 10 minutes, the checked `?next` kept in that same cookie and given back to `complete` as `returnTo` (a session or second factor lands on it unless the outcome sets its own), a 404 for a provider outside `providers`, then a session cookie, the second-factor page or `/sign-in?error=<code>` (an `error` outcome's optional `params`, e.g. `{ minutes: 5 }`, are added as `&minutes=5`); see the [session guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/session.md#social-sign-in) |
| `TOKEN_PAGE_HEADERS` | `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex, nofollow`, for a page whose URL carries a token |

From `@softistx/alxia-react-router/session/react` (`react` and `react-router` are its only imports; every hook renders on the server):

| export | |
| --- | --- |
| `useSignOut({ action?, before?, next? })` | `{ signOut(call?), busy }`: posts `{}` (or `{ next }`) as JSON to `action` (default `/sign-out`) after `before()`, whose failure never keeps the user signed in; `busy` until the navigation ends. `next` (or `signOut({ next })`, which wins) is the path to come back to after signing in again: the sign-out action redirects to `/sign-in?signed-out=1&next=…`; a path that leaves the site is dropped |
| `SIGN_OUT_PATH`, `SignOutOptions`, `SignOutCall`, `signOutBody(next)`, `signOutAfter(before, submit)` | `/sign-out`, the options, a call's, the body posted (`{}` for an unsafe `next`), and the step `useSignOut` is built on |
| `useLinkPost()`, `refusalOf(answer)`, `LinkAnswer`, `LinkPostOptions`, `LinkRefusal` | `{ send, busy }`: `send(body)` posts JSON to the page's action (`useLinkPost({ action })` or `send(body, { action })` post to another route's, such as a resource route) and resolves the form refusal `{ form?, retryAfter?, email? }` (from the answer's `formError`, `retryAfter`, `fieldErrors.email`), or `undefined` when nothing was refused or a navigation aborted the post; any other failure rejects. `refusalOf` is the pure mapping |
| `useLinkFragment({ drop? }?)`, `LinkFragmentOptions` | the fragment a mail link carries (`/accept#<code>`, which never reaches a server or a `Referer`), decoded, read once: `undefined` until hydrated, `null` when absent or empty; `drop: true` removes it from the address bar with `history.replaceState`; the value survives Strict Mode's second effect run |
| `useLinkParam(name, { drop?, live? }?)`, `LinkParamOptions` | a mail link's query parameter, read once (`null` when absent or empty); `drop: true` removes it from the address bar with `history.replaceState`; `live: true` follows the URL, for a parameter a redirect adds to the same mounted route |
| `useCodeField(schema, refusal)`, `CodeField`, `CodeSchema` | a one-code field with no form library: `{ code, setCode, ref, error, check() }` over a synchronous Standard Schema; each new `refusal` object clears the refused code and focuses the input |
| `useStepUpReplay({ answer, replay, request, confirm, action?, spendsCode? })`, `StepUpReplayOptions` | a refusal carrying `stepUp` opens the step-up; `request` and `confirm` are your own typed `post`s (a `StepUpChannel`: `post`, settled `answer`, `busy`, `reset?`); once the code is accepted `replay()` sends the refused action again, except an action that `spendsCode` after a second-factor step-up (then `confirmedNotice` is true until `action` changes to a new value, i.e. a new action is posted, or `cancel()`). A `replay()` that posts nothing leaves the dialog confirming: call `cancel()`. A cancel forgets late answers. Returns `{ open, dialogProps, cancel, confirmedNotice, dismissNotice, stepUp }` (`dismissNotice()` clears the notice without a new action) |
| `useStepUpRunner<Request, Outcome>({ answer, post, request, confirm, spendsCode? })`, `StepUpRunnerOptions` | `useStepUpReplay` with the bookkeeping done: `run(request)` posts it and resolves with the settling answer, or `'cancelled'` (dialog cancelled). `post` may return a promise of the outcome, which then settles the run; an error thrown by `post` rejects `run()`; a replaced run settles with its own outcome. A `stepUp` answer opens the dialog and the same request is posted again once confirmed. One runner per fetcher key. Returns `{ run, busy, dialogProps, cancel, confirmedNotice, dismissNotice }` |
| `useStepUp({ request, confirm, onConfirmed })`, `StepUpOptions`, `StepUpChannel` | the step-up under it: `{ phase, via, props, message, busy, start(), submit(code), release() }` |
| `asksStepUp(answer)`, `stepUpDialogPhase(state)`, `StepUpDialogPhase` | whether an answer asks for a step-up, and the dialog's phase (`'asking' \| 'failed' \| 'code' \| 'expired' \| 'confirmed'`) |
| `requestAnswerOf(data)`, `confirmAnswerOf(data)` | narrow the data of `route()`'s union to one intent's answer, to type each channel |
| `dialogPropsOf(stepUp, open, cancel)`, `StepUpDialogProps` | the props a step-up dialog is given: `open`, `phase`, `via` (kept in every phase once a challenge was granted), `props`, `message`, `busy`, `confirming` and the handlers |
| `useOnRefusal(refusal, handler)` | the core under it, for any form library: `handler` runs once per new refusal, not for one present at mount |

```tsx
import { useLinkFragment, useLinkParam, useLinkPost, useSignOut } from '@softistx/alxia-react-router/session/react';

const token = useLinkParam('token', { drop: true });
const linked = useLinkParam('state', { live: true }); // follows a redirect to this same route
const code = useLinkFragment({ drop: true }); // /accept#<code>: undefined until hydrated, then string | null
const { signOut, busy } = useSignOut({ next: '/orders' }); // or signOut({ next }) per call
const { send, busy: posting } = useLinkPost(); // send({ link }) resolves { form, retryAfter, email } | undefined
```

From `@softistx/alxia-react-router/session/model` (it pulls in no other module):

| export | |
| --- | --- |
| `safeNext(value)`, `HOME` | `value` when it is a path of this site (search and hash kept), else `/` (`HOME`): a `//`, a scheme, a backslash, a control character, more than 2000 characters or a dot segment that leaves the site |
| `clavixStepUpUrl(next?, { start?, prompt? })`, `ClavixStepUpUrlOptions` | the start URL of a Clavix step-up (`/auth/clavix?step-up=1&next=…`, a safe `next`), for a link built in the browser; also exported by `/clavix` |
| `signInPath(next, { query?, path? }?)` (`path` must be a path of this site with no query or fragment, a `TypeError` otherwise), `secondFactorPath(next)`, `SIGN_IN_PATHS`, `SignInPaths` | the sign-in page's URL coming back to `next`, the second-factor page's, and the default paths `/sign-in` and `/sign-in/second-factor` |
| `TOTP_CODE` | the regular expression of an authenticator app's code: six digits |
| `SecondFactorKind`, `SignInStatus`, `StepUpVia` | `'code' \| 'recovery'`, `'signedIn' \| 'secondFactor'` and `'email' \| 'secondFactor'` |
| `stepUpReducer`, `INITIAL_STEP_UP`, `StepUpState`, `StepUpAction`, `StepUpPhase` | the step-up's state on the page, with no React: `phase`, `via`, `challenge`, `attemptsLeft`, `locked`, `error`, `message` (the last refusal worded), `retryAfter`, `pending`, `resent` |
| `stepUpProps(state)`, `StepUpProps` | what a code form shows (`via`, `attemptsLeft`, `locked`, `error`, `retryAfter`, `pending`, `resent`; never the challenge or the message), for a step-up dialog's props |
| `StepUpRequestAnswer`, `StepUpConfirmAnswer`, `StepUpError` | what `stepUpSteps` answers, which the reducer takes as it is (a throttle carries `retryAfter`); `StepUpError` is `'invalid' \| 'expired' \| 'failed' \| 'throttled'` |
| `postLinkRequest(path, email, options?)`, `postLinkArgs(path, body, fields, options?)`, `LinkPostRefusal`, `LinkPostOptions`, `LINK_JSON_HEADER` | post JSON to a link route behind `handingOver` and return a promise form's refusal (`{ form, retryAfter, ...fields }`, `undefined` when accepted or a redirect is followed); `options` is `{ fetch?, navigate?(location, { replace }), unreachable? }` |

From `@softistx/alxia-react-router/document`:

| export | |
| --- | --- |
| `DocumentNonce({ nonce, children })`, `DocumentNonceProps` | the provider of this response's CSP nonce, for the server render: wrap the router with `nonceOf(loadContext)` in `entry.server.tsx` |
| `useNonce()` | the page's CSP nonce: the provider's on the server, the first script or `csp-nonce` meta of the `<head>`'s (else the first `script[nonce]`'s) in the browser (read once and cached), `undefined` when there is none |
| `InlineScript({ code, nonce? })`, `InlineScriptProps` | an inline `<script>` with `nonce ?? useNonce()`; the code is not escaped, so it is a constant of yours, and `</script` or `<!--` in it throws a `TypeError`; no `nonce` attribute when there is no nonce |
| `CspNonceMeta()` | `<meta property="csp-nonce" nonce>`, the nonce for what a UI library adds at runtime |
| `createPageLanguage({ languages, fallback, browser? })` | `PageLanguage`: `pageLanguage`, `metaLanguage`, `chooseLanguage`, `useChosenLanguage`, for `<html lang>`, a route's `meta` and a language menu |
| `PageLanguage`, `PageLanguageOptions` | the types of the instance and of its options |
| `textDirection(language)` | `'ltr'` or `'rtl'` for `<html dir>`, from the base language |

From `@softistx/alxia-react-router/entry`:

| export | |
| --- | --- |
| `createEntry({ streamTimeout?, nonce?, isBot?, rootData?, onError? })`, `EntryOptions`, `Entry` | `/entry`: `{ handleRequest, streamTimeout }` (`Entry`), `entry.server.tsx` for Bun on the web stream renderer |
| `handleRequest`, `streamTimeout`, `HandleRequest` | `/entry`: the default entry (`createEntry()`), its `5_000` and the type of `handleRequest` (assignable to React Router's `ServerEntryModule['default']`) |

From `@softistx/alxia-react-router/navigation` (`react` and `react-router` are its only imports; both hooks render on the server):

| export | |
| --- | --- |
| `useFocusOnNavigate()` | a ref to put on the page heading: focus moves to it after a `PUSH` or `POP` that changed the pathname, not on the first render, a `REPLACE` or a search-only change; it gets `tabIndex={-1}` when it has none |
| `useRouteTransition(duration?)`, `RouteTransition`, `DEFAULT_TRANSITION_MS` | `{ pathname, transitioning }`: `transitioning` is `true` for `duration` ms (default `200`) after the pathname changed, `false` on the first render and for a search or hash change |

From `@softistx/alxia-react-router/lists` (`react` and `react-router` are its only imports; every hook renders on the server):

| export | |
| --- | --- |
| `useSearchChange({ resetKeys? })`, `SearchChange`, `SearchChangeOptions` | `(changes: SearchChange) => void`: a record sets a parameter given a string, deletes one given `null` or `undefined`, and deletes `resetKeys` (default `['after']`); a `URLSearchParams` replaces the whole search, and an updater `(prev) => URLSearchParams` computes it (`resetKeys` does not apply to these two); the history entry is replaced and the scroll position kept |
| `useSameRouteLoading()` | `true` while a navigation is loading and its pathname is the current one (another search of the list), `false` for any other page |
| `usePagedRows(firstPage, rowsOf, { cursorParam?, nextOf? }?)`, `PagedRows`, `PagedRowsOptions` | `{ rows, next, loading, error, loadMore }`: appends the pages the same route answers to `?<cursorParam>=<next>` (default `after`, `nextOf` default `page.next`) through `useFetcher`; starts over when `firstPage` is another object; a failure keeps the rows and sets `error` (an answer that is not a page), and data that is not a page is ignored |
| `connectionPage(wanted, pageSize, fetchPage, { maxFirst? }?)`, `ConnectionPage`, `ConnectionPageOptions`, `ConnectionSlice`, `FetchConnectionPage`, `DEFAULT_MAX_FIRST` | a loader's numbered page over a cursor-paged connection: calls `fetchPage(first, after)` from the start, following `endCursor`, never asking more than `maxFirst` (default `100`), until page `wanted` is filled; answers `{ rows, total, page, pageCount, skip }`, `rows` being that page's alone; a page past the last gives the last one; stops on `hasNextPage: false`, a missing or repeated `endCursor` or an empty answer; a `RangeError` when `wanted`, `pageSize` or `maxFirst` is not an integer of at least 1 |
| `nodesOf(connection)`, `EdgesConnection` | the nodes of a connection's `edges { node }`, in order, as a new array; `[]` for a `null` or `undefined` connection or `edges`, and a `null` edge or node is skipped |
| `orFailed(after, run)`, `FAILED`, `isFailedPage(value)`, `FailedPage` | the loader half of `usePagedRows`: `run()`'s answer; an error is rethrown when `after` is empty, and with an `after` it answers `FAILED` (`{ failed: true }`, typed `Promise<T \| FailedPage>`), except a 3xx `Response`, which is rethrown. `isFailedPage` narrows an answer |

From `@softistx/alxia-react-router/help` (`react` and `react-router` are its only imports) and `/help/check` (Node and Bun):

| export | |
| --- | --- |
| `loadHelpFlows({ docs, captures, lang, fallbackLang? })`, `HelpFlows`, `LoadHelpFlowsOptions` | parses and validates the `docs/flows/*.md` of `import.meta.glob` (`?raw`) and resolves each capture to its four URLs (`?url` glob); throws a `FlowFormatError` naming file and line |
| `useHelpFlows(help, { roles })`, `resolveHelp(help, routeIds, roles)`, `HelpAnswer` | `{ flows, fallback, roles, role, allRoles, otherRoles }`: the flows citing a current route match (the role overviews when none does), the user's roles with a flow (the tabs), the one to preselect and the other roles; the shape of `HelpSheet` |
| `HelpPanel(props)`, `HelpPanelProps`, `HelpPanelSheetProps`, `HelpPanelSheetExtra`, `HelpPanelSheetPropsProp`, `HelpPanelButtonState`, `HelpBundle` | the help button and its sheet, loaded on the first open: `load` (flows per language) and `loadSheet` (a module with a default export taking `HelpPanelSheetProps`) together, one `onLoadError` and a retry on failure, no double load, nothing rendered without `roles`; `renderButton({ onOpen, open, loading })` draws the button; headless. Generic over the sheet's props: `sheetProps` is forwarded to the sheet, required only when the sheet declares required extra props, and it cannot override `help`, `roles`, `open` or `onOpenChange` ([guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/help.md#passing-data-to-the-sheet-sheetprops)) |
| `useGuideRole({ roles, initialRole, guideUrl })`, `UseGuideRoleOptions`, `GuideRoleState`, `highestGuideRole(roles, order, fallback?)` | `{ role, roles, canPick, setRole, file }`: the picked role (always one of `roles`) and `guideUrl(role)` for the PDF reader; `highestGuideRole` is the role to open on: the first of `order` the viewer may read, else their first role, else `fallback` (the last of `order`) |
| `parseFlow(source, file)`, `FlowFormatError`, `HelpFlow`, `HelpStep`, `HelpCapture`, `captureFile(name, width, theme)`, `CAPTURE_WIDTHS`, `CAPTURE_THEMES`, `CaptureWidth`, `CaptureTheme`, `ParsedFlow` | one flow file and its types; a capture is `<name>.<1440\|360>.<light\|dark>.webp` |
| `checkHelp({ root?, routes?, flows?, ignore?, config? })`, `readRouteConfig`, `flattenRoutes`, `matchesIgnore`, `routeId`, `RouteEntry`, `FlatRoute`, `CheckHelpOptions`, `CheckHelpResult`, `HelpProblem` | `/help/check`: fails on a screen route no flow covers (a flow citing a layout covers the screens under it), a route a flow cites that does not exist, a missing capture; also `alxia-react-router help check` |

From `@softistx/alxia-react-router/oauth` (`react-router` is its only package import):

| export | |
| --- | --- |
| `oauthConsent({ json, errors, viewer, caller, find, approve, deny, choices?, requireBound?, requireBinding?, bindingHeader?, origin?, notFound?, stepUpRequired? })`, `ConsentOptions`, `ConsentRoute`, `ConsentRedirect`, `ConsentInput`, `ConsentBound` | `{ loader(request), action(request, language) }` for the consent route: the loader answers `{ pending, viewer, choices }` with `Cache-Control: no-store` (a 404 with `pending: null` for an unknown request); the action approves or denies the posted JSON and answers a `ConsentAnswer` |
| `oauthGrants({ list, revoke, scopes?, notFound?, stepUpRequired? })`, `GrantsOptions`, `GrantsRoute`, `GrantScope`, `GrantScopeInfo` (each takes the key type `K extends string`, inferred from `scopes`), `GrantLike`, `ListedGrant`, `RevokeResult` | `{ list(ctx), revoke(ctx, id) }` for the connected apps: grants newest first with mapped scopes; `revoke` answers `revoked`, `already-revoked` or `step-up` |
| `consentShouldRevalidate(args)` | the route's `shouldRevalidate`: `false` after a submission, React Router's default otherwise |
| `requestIdOf(url)` | the `request_id` (else `request`) of an authorization link, trimmed; `undefined` when empty |
| `boundConsentRequest(request, origin?)`, `consentBindingOf(request, header?, origin?)`, `consentRequestOf(response, origin, path?)`, `consentBindingCookie(id, secure)`, `consentCookieName(secure)`, `ConsentBinding`, `CONSENT_COOKIE`, `CONSENT_COOKIE_PLAIN`, `CONSENT_PATH`, `CONSENT_REQUEST_HEADER`, `CONSENT_COOKIE_MAX_AGE` | the request binding: the id the cookie names, `{ requestId, headers }` for the `caller`, and the pieces `mcpRelay` uses to set the cookie. `/mcp` also exports the four names |
| `followableRedirect(value)` | the normalised address when `http:` or `https:`, else `undefined` |
| `isRouteRefusal(value)`, `routeRefusalStatus(value)`, `RouteRefusal`, `DataRefusal` | re-exported from `/errors`, to recognise what the consent action throws and read its status |
| `ConsentAnswer`, `ConsentDecisionIntent` | the types of the action's answer and of `'approve' \| 'deny'` |

From `@softistx/alxia-react-router/clavix` (`react-router`, `/session`'s cookies and `jose`, an optional peer; see [the guide](docs/guide/clavix.md)):

| export | |
| --- | --- |
| `clavixRoutes(options)`, `ClavixRoutesOptions`, `ClavixRoutes`, `ClavixPaths`, `ClavixRelay` | the sign-in, callback and sign-out routes, `landing`, `sendOf`, `viewer`, `relay`, `apiUrl`, `middleware`, `withRefreshedCookies`, `ready` |
| `SessionExpired`, `isExpiredAnswer`, `ClavixOriginError` | an ended session (its `answer` is the redirect or the 401) and the refusal of a call outside `api.publicUrl` and `api.internalUrl` |
| `clavixAccountUrl`, `clavixAccountMessages`, `ClavixAccountMessages` | the hosted account page of an issuer and its words (the card is in `/clavix/react`) |
| `clavixStepUpUrl(next?, { start?, prompt? })`, `ClavixStepUpUrlOptions`, `CLAVIX_STEP_UP_PARAMS`, `ClavixStepUp`, `ClavixRoutes.stepUpUrl(next?, { prompt? })`, option `stepUp` | the step-up: `{ acrValues, prompt? }` allow-list, the start URL `?step-up=1&next=…` with a safe `next`, and the query names the start route reads |
| `safeNext`, `HOME` | the same `safeNext` as `/session/model`: a path of this site, else `/` |
| `appendSetCookies`, `rewritingFetch`, `ApiUrls`, `Send` | cookie and fetch helpers, and the types of `sendOf` |
| `clavixRefusalOf`, `needsReference`, `supportReference`, `isSupportReference`, `clavixNoticeOf`, `clavixToneOf`, `clavixNoticeText`, `clavixMessages`, `CLAVIX_PARAMS`, `CLAVIX_REFUSALS`, `ClavixLanding`, `LandingOptions`, `ClavixNotice`, `ClavixTone`, `ClavixRefusal`, `ClavixMessages` | Clavix's refusals and notices, worded for the page |

From `@softistx/alxia-react-router/clavix/react` (`react` and `@softistx/material/components`, optional peers; see [the guide](docs/guide/clavix.md#the-account-page)):

| export | |
| --- | --- |
| `ClavixNoticeAlert`, `ClavixNoticeAlertProps` | the sign-in notice as one material `Alert`, tone from `clavixToneOf`, the copyable reference and the « Leave Clavix » link; `null` renders nothing |
| `clavixNoticeReferenceOf(notice)` | `{ value }` for `AuthCard`'s `noticeReference`, or `undefined` |
| `ManagedIdentityCard`, `ManagedIdentityCardProps`, `ClavixAccountRow` | the account page's read-only identity with a tonal « Manage in Clavix » link in a new tab (`href` overrides `<issuer>/account`; `emailVerified={false}` badges the e-mail; `rows` adds `'password'` and `'deletion'` rows) |
| `clavixAccountUrl(issuer)`, `clavixAccountMessages`, `ClavixAccountMessages` | `<issuer>/account` or `null`; the English and French words (also exported by `/clavix`) |

From `@softistx/alxia-react-router/oidc` (`react-router`, `/session`'s cookies and `jose`, an optional peer):

| export | |
| --- | --- |
| `oidcClient(options)`, `OidcOptions`, `OidcClient`, `OidcUser`, `OidcCallbackOptions` (`{ beforeExchange? }`: runs once the request matches a sign-in, before any call to the issuer; an `OidcError` it answers is thrown and keeps the challenge cookie), `OidcSignInOptions` (`{ acrValues?, prompt? }`: a step-up; the callback throws `acr-mismatch` when the id token's `acr` is not requested and `subject-mismatch` when its `sub` is not the signed-in user's) | `{ signIn(request, options?: OidcSignInOptions), callback(request, options?: OidcCallbackOptions), oidcUser(request), requireOidcUser(request), refresh(user, options?: RefreshOptions), logout(request), names }`; `oidcUser` is `{ claims, accessToken, idToken, expiresAt, headers, dpop, fetch }`; options `par` (`'auto' \| 'always' \| 'never'`), `dpop` (`{ alg?: 'ES256' \| 'EdDSA' }`), `issuerTimeoutMs` (the most one call to the issuer may take, 10000), `revokeOnLogout`, `revokeTimeoutMs`, `onRevokeError`, `sessionLimit`, `refreshSkewSeconds` (seconds before the end to refresh, 60) and `refreshFlightMs` (ms a refresh is shared by parallel requests, 10000; `oidcClient` throws a `TypeError` at start-up unless it is finite and from 0 to 2147483647, see [troubleshooting](docs/troubleshooting.md#typeerror-oidcclient-refreshflightms-must-be-a-finite-number-of-milliseconds-from-0-to-2147483647-oidc)) |
| `generateDpopKey(alg?)`, `signDpopProof(key, { method, url, accessToken?, nonce? })`, `DpopKey`, `DpopBinding`, `DpopAlgorithm`, `DpopProofInput` | DPoP proofs (RFC 9449) for code that keeps its own key; `OidcUser.dpop` is a `DpopBinding` (`thumbprint`, `proof`, `headers`, `fetch`) or `null` |
| `oidcFromEnv(source?)`, `OidcEnvSource` (`{ prefix?, env?, readFile?, statFile? }`), `OidcEnvOptions` (what it returns), `OidcEnvError` | async: the issuer, client id and secret, redirect URI (the issuer's and redirect URIs are `https:`, or `http:` on loopback: `localhost`, `127.0.0.1`, `[::1]`), session secret (each secret from `<NAME>_FILE`, a single-value file only its owner can read, or `<NAME>`), cookie name and post-logout address from `OIDC_*` variables, to spread into `oidcClient` (`secure` stays yours); one `OidcEnvError` (`problems`) lists everything wrong |
| `signInRoute(oidc, options?)`, `callbackRoute(oidc, options?)`, `signOutRoute(oidc, options?)`, `SignInRouteOptions` (`guard`, `limit`, `onLimited`), `CallbackRouteOptions` (`guard`, `limit`, `onError`, `errorPath`), `SignOutRouteOptions` (`guard`, `origin`, `redirectTo`) | the route modules' `loader` and `action`: sign-in redirects to the issuer; callback answers an `OidcError` (a redirect to `errorPath?sign-in-error=<code>` by default); sign-out is a same-site POST that calls `logout` (RP-initiated when discovery has `end_session_endpoint`) |
| `SignInLimit`, `SignInStep`, `SignInVerdict` (from `/oidc` and `/clavix`) | the optional limit per visitor address: `check({ ip, step })` runs before any call to the issuer (for a callback, only once it matches a sign-in this browser started; a start another site makes without navigating is a 403, not counted), and a refusal is a `rate-limited` `OidcError` with `retryAfterSeconds` (`limit` on the routes, `signInLimit` on `clavixRoutes`; [guide](docs/guide/oidc.md#a-limit-per-visitor-address)) |
| `SessionLimit`, `SessionCall` (from `/oidc` and `/clavix`) | the optional limit per copy of a session: `check({ key, call })` runs before a refresh reaches the issuer and before a sign-out revokes, `call` being `'refresh'` or `'sign-out'` and `key` a hash of the issuer, the client id and the token presented, new at each rotation; a `check` is waited for `issuerTimeoutMs` on a refresh and half of `revokeTimeoutMs` at most at sign-out; a refused refresh is a transient `rate-limited` `OidcError` that keeps the session, a refused sign-out only skips the revocation; with a limit, a refresh token answered `invalid_grant` and a completed revocation are remembered and not sent again (`sessionLimit` on `oidcClient` and `clavixRoutes`; [guide](docs/guide/oidc.md#a-limit-per-session)) |
| `dpopFetch(oidc, user, options?)`, `DpopFetchOptions` (`onUser`), `DpopFetch` | `fetch` for API calls as the user: `Authorization: DPoP` and a proof (`htm`, `htu`, `ath`, `jti`), one retry on `use_dpop_nonce`; it refreshes an ended token with `oidc.refresh` from the last user it got; `Bearer` on a bearer session |
| `oidc.refresh(user, { force? })` | the user refreshed from its own tokens (not the request's cookie, whose refresh token a rotation spends) when its access token ends within `refreshSkewSeconds`, else `user` itself (`force` refreshes anyway); its `headers` hold the `Set-Cookie` |
| `OidcError`, `OidcErrorCode`, `RefreshOptions` | what `callback` throws: a `code`, a `next` (a refused step-up's, once the challenge opened) and the `headers` that clear the spent challenge. `transient` is `true` when the issuer could not answer (network, timeout, 408, 429, 5xx): `requireOidcUser` then throws it and keeps the cookie ([guide](docs/guide/oidc.md#when-the-issuer-is-down)). `RefreshOptions` is `{ force?, onFailure? }` |

From `@softistx/alxia-react-router/api-keys` (`react-router` is its only import):

| export | |
| --- | --- |
| `apiKeys({ errors, list, create, revoke, notFound?, stepUpRequired? })`, `ApiKeysOptions`, `ApiKeysRoute`, `ApiKeyLike`, `CreatedApiKey` | `{ list(ctx), create(ctx, input, language), revoke(ctx, id, language) }`: the keys newest first; a creation answers `CreateKeyAnswer` (`{ ok: true, intent: 'create-key', secret, apiKey }`, `no-store`, or a refusal with `stepUp`); a revocation answers `RevokeKeyAnswer` (an unknown key is `alreadyRevoked`) |
| `CreateKeyAnswer`, `RevokeKeyAnswer` | what the page's fetcher reads |

From `@softistx/alxia-react-router/oauth/react` (`react` and `react-router` are its only imports):

| export | |
| --- | --- |
| `useConsent(requestId, { request, confirm, go?, action? })`, `UseConsentOptions` | `{ approve(bound?), deny, pending, expired, error, dialogProps }`: posts the decision as JSON (`approve`'s `bound`, a `ConsentBound`, with it), replays it after the shared step-up (`useStepUpReplay`), follows the callback with a hard navigation (`go`) and holds `pending` until the page is left |

From `@softistx/alxia-react-router/link` (`react` and `react-router` are its only imports; it renders on the server):

| export | |
| --- | --- |
| `RouterLink`, `RouterLinkProps` | React Router's `Link` as a UI library's link component: takes `href` (or `to`), spreads `className`, `children`, `ref` and every anchor prop onto the `<a>`, keeps `Link`'s own props (`replace`, `prefetch`, `reloadDocument`, ...); `prefetch` is `"intent"` unless given |

From `@softistx/alxia-react-router/fetcher` (`react` and `react-router` are its imports; it renders on the server):

| export | |
| --- | --- |
| `useFetcherAnswer(fetcher, onAnswer?)`, `AnswerSource` | `onAnswer(answer)` once per answer that arrives while the fetcher is idle and differs from the last one seen (the data present at mount counts as seen); the handler is read from a ref; returns the latest answer handed over, `undefined` before the first |
| `useFetcherDone(fetcher, isDone, onDone)` | `onDone()` once per new answer that `isDone(data)` accepts, while the fetcher is idle (a save done: close the dialog); the data present at mount counts as handled, so a dialog that reopens does not fire again; `isDone` and `onDone` are read from refs |
| `authRefusal(answer, fields)`, `AuthAnswer`, `AuthRefusal` | maps an auth route action's answer `{ sent?, formError?, retryAfter?, fieldErrors? }` to the refusal an auth form's `onSubmit` returns, `{ form, retryAfter, <field> }` for the listed `fields` (no `form` when `retryAfter` is set: the forms word the wait), or `undefined` when `sent` is true |
| `useFetcherPromise(fetcher, { refusal?, settleOn? }?)`, `FetcherPromiseOptions`, `FetcherPromiseAborted`, `FetcherPromiseNoAnswer` | returns a stable `run(submit)` that calls `submit` (`() => fetcher.submit(...)`) and returns a Promise settled by the fetcher's next new answer: resolved with it, or rejected with an `Error` when `refusal(answer)` returns a message (or your own `Error`); an answer held before the call never settles it; a second `run` while one is pending rejects the older with `FetcherPromiseAborted` (`reason: 'superseded'`); an unmount rejects the pending one (`'unmounted'`); a submission that ends idle with no new answer (`null`, `undefined` or the same data) rejects with `FetcherPromiseNoAnswer`; a `submit` that throws rejects with its error; `settleOn: 'answer'` (default `'idle'`) settles on the action's answer while the loaders still revalidate |
| `useFormRefusal(result)`, `FormRefusalResult` | `useFormRefusal(fetcher.data)` returns the `FormErrors` of a fetcher answer that carries `fieldErrors` (`apiErrors.formRefusal`'s), `undefined` for no answer, a done step or a refusal without them; stable for one answer |
| `useVisibleInterval(callback, ms, { enabled?, runOnVisible? }?)`, `VisibleIntervalOptions` | runs `callback` every `ms` only while `document.visibilityState` is `'visible'` (a tick while hidden is skipped); when a hidden page becomes visible after at least `ms` since the last run it runs at once (`runOnVisible`, default `true`); `enabled: false` stops it; the callback is read from a ref, so a new function never restarts the timer; the timer and listener are cleared on unmount; nothing starts on the server |
| `useVisibleRevalidation(ms, { enabled? }?)` | `useVisibleInterval` over `useRevalidator`: revalidates the route's loaders every `ms` while the page is visible, skipping a tick while a revalidation is in flight |
| `useRevalidateOnFocus({ minHiddenMs?, enabled? }?)`, `RevalidateOnFocusOptions` | `useRevalidator` on the page's return, no timer: when the tab becomes visible or the window gains focus after being hidden or blurred for at least `minHiddenMs` (default `30_000`), revalidates the route's loaders once; skips a revalidation already in flight; `enabled: false` removes the listeners |
| `useDebouncedFetcher(value, to, { delayMs?, minLength?, enabled?, key?, keep? }?)`, `DebouncedFetcher`, `DebouncedFetcherOptions`, `DebouncedFetcherState` | a resource route loaded for what is typed: one `fetcher.load` after `delayMs` (250) without a change and from `minLength` (1) trimmed characters; `to` is a URL or `(value) => url`; returns `{ data, stale, state, retry }`: `data` is the answer for the value as it stands, else the previous one with `stale` set; `state` is `'idle' \| 'waiting' \| 'loading' \| 'done'`; `keep(answer)` filters what may stay as the stale answer; `retry()` (stable) asks again at once |

From `@softistx/alxia-react-router/mcp` (needs `@softistx/alxia-proxy`, installed by the app):

| export | |
| --- | --- |
| `mcpRelay({ api, secret: { header, value }, timeout?, consent? })`, `McpRelayOptions` | a `beforeAll` plugin relaying the paths of `MCP_RELAY_PATHS` (`@softistx/alxia`) to `api`; see the guide |
| `CONSENT_COOKIE`, `CONSENT_COOKIE_PLAIN`, `CONSENT_PATH`, `CONSENT_REQUEST_HEADER` | the binding cookie's names (`__Host-` over HTTPS, plain over HTTP), the consent path and the header `oauthConsent` forwards; the same names as `/oauth` |

From `@softistx/alxia-react-router/subscription` (no import, no peer):

| export | |
| --- | --- |
| `createSubscriptionProxy({ endpoint, allow, getToken, headers?, origin?, heartbeatMs?, fetch? })`, `SubscriptionProxy`, `SubscriptionProxyOptions`, `SubscriptionArgs` | a resource route's `loader` (GET) and `action` (POST) relaying GraphQL subscriptions over SSE (graphql-sse's distinct connections mode). `allow` is `{ [operationName]: document }`: the proxy sends its own document, the client's `query` and `extensions` are ignored and an unknown name is a 403. Both methods refuse a cross-site request (403) and a POST that is not JSON (415); 401 without a token; 400 for a malformed or oversize request (body 64 KiB, query string and variables 16 KiB); the bearer and `headers` upstream (`headers(request, { request, context, params })`: a function gets the route's context, which never leaves it), a heartbeat comment every `heartbeatMs` (15000), the upstream aborted with the client, a pulled relay with a 1 MiB cap per event, an upstream 429 passed on with `Retry-After` and `retryAfter`, 502 for an upstream failure |

From `@softistx/alxia-react-router/subscription/react` (imports `react` and `@softistx/graphql-client/react`, an optional peer):

| export | |
| --- | --- |
| `useLiveSubscription(document, variables, { keyOf?, versionOf?, onChange, revalidate?, skip? })`, `UseLiveSubscriptionOptions`, `LiveSubscription`, `LiveControls` | a subscription kept alive: returns `{ status, retry, revalidate }`. `status` is `'connecting' \| 'live' \| 'reconnecting' \| 'stopped'`; `onChange(event, { revalidate })` gets each fresh event (one with a lower `versionOf` than the highest seen for its `keyOf` is dropped); `revalidate()` runs at most once per 300 ms of quiet (2 s at most under a steady stream) and after every reopen but the first. Without `versionOf` and `revalidate` every event is delivered and nothing is read again. `retry()` reopens a stopped stream; `skip` connects nothing |
| `createLiveController(options)`, `LiveControllerOptions`, `LiveStatus` | the rules apart from React, with an injectable `timers` and `random`, for a hook of your own |
| `classifyEnd(error?)`, `EndKind` | what an ended stream calls for: `{ kind: 'stop' }` (a 401, any other 4xx) or `{ kind: 'retry', afterMs? }` (a 429's `retryAfter`, a 5xx, a network error, `realtime.session-ended`, a clean complete) |
| `backoffDelay(attempt, random)`, `BACKOFF_MIN_MS`, `BACKOFF_MAX_MS` | the wait before reconnect `attempt`: 1 s doubling to 30 s, spread over its upper half |
| `createVersions()`, `createRevalidateScheduler(timers, fire)`, `REVALIDATE_DEBOUNCE_MS`, `REVALIDATE_MAX_WAIT_MS` | the highest version per key, and the debounced read |

From `@softistx/alxia-react-router/media` (no import, no peer):

| export | |
| --- | --- |
| `proxyMediaRead(args, options)` | a resource route's `loader`: `GET` and `HEAD` of a file or a rendition, relayed with the session's Bearer |
| `accountPictureRelay({ upstream, hasSession, signedOut, signRequest \| send, headers?, apiPath?, origin?, fetch?, timeout? })`, `AccountPictureRelayOptions` | a resource route's `loader` for `GET /media/accounts/:accountId/picture?v=`: same-site only, id and version checked first, `signedOut` without a session or on a 401, `signRequest` signs the upstream request (or `send` signs, sends and retries, returning the `Response`), the answer streamed |
| `proxyMediaWrite(args, options)` | a resource route's `action`: `PUT <kind>` (the raw file, streamed; 413 before the API when the declared length is over `maxBytes`) and `DELETE <kind>/<key>`; 401 without a session, unless `anonymous` |
| `MediaProxyOptions` (`api`, `kinds`, `getToken`, `headers?`, `origin?`, `prefix?`, `apiPrefix?`, `fetch?`, `onRefusal?`, `onSuccess?`, `forwardQuery?`, `requireHeaders?`, `anonymous?`), `MediaArgs`, `MediaKindLimit`, `MediaRefusal`, `MediaSuccess`, `MediaHookResult` | the options and the route's arguments |

From `@softistx/alxia-react-router/media/client` (no import, no peer; browser only, safe in the client bundle):

| export | |
| --- | --- |
| `uploadMedia(kind, file, { onProgress?, signal?, basePath?, timeoutMs?, headers?, query? })` | `PUT /media/<kind>?<query>` on `XMLHttpRequest`: `onProgress(0..100)` while the body goes up, abort through `signal`; resolves `{ key, contentType, size }`. Fits an upload field's `onUpload(file, onProgress, signal)` |
| `accountPictureUrl(accountId, pictureVersion?)`, `ACCOUNT_PICTURE_PATH` | the `src` of a Clavix account's picture, `/media/accounts/<id>/picture?v=<version>` |
| `MediaUploadError` (`reason`, `status`, `code?`, `body?` (the whole JSON refusal), `retryAfter?`, seconds from `Retry-After` as seconds or an HTTP date, `undefined` when absent), `MediaUploadReason`, `reasonOf(status)` | what it rejects with; `reason` is `unauthenticated`, `forbidden`, `length_required`, `too_large`, `type_refused`, `rate_limited`, `unavailable`, `timeout`, `failed`, `network`, `invalid_response` or `aborted` |
| `MediaUploadResult`, `UploadMediaOptions` | the types |

The `alxia-react-router` bin, run with `bunx`:

| command | |
| --- | --- |
| `reveal [--force]` | writes the default server to `app/server.ts`, or to `alxia({ entry })`'s file; refuses an existing file without `--force` |
| `twa [--config <file>] [--no-gitignore]` | reads `twa.config.json`, writes `<directory>/twa-manifest.json`, runs `bunx @bubblewrap/cli` to generate the Android project and build the signed `.aab` and APK, and prints the signing key's SHA-256 fingerprint for `assetLinks`. The keystore and both passwords come from owner-only files (0600 or 0400), passed to Bubblewrap in its environment; it appends the Android project's and the secrets' entries to `.gitignore` unless `--no-gitignore` |

## Documentation

- [Documentation index](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/README.md): every page, and when to read it.
- [A BFF signing in with Clavix](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/clavix.md): `clavixRoutes`, the sign-in landing, the refusal notices and the relays.
- [A relying party of an OIDC issuer](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/oidc.md): `oidcClient`, `oidcFromEnv`, the route helpers, `dpopFetch`, the options and the limits.
- [Flow docs per role](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/help.md): the `docs/flows` format, loading, `useHelpFlows`, the lazy `HelpPanel`, `useGuideRole` and the coverage check.
- [Getting started](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/getting-started.md): a new app, the official template or an existing app.
- [How it works](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/how-it-works.md): dev, the build and `vite preview`, and what the build sets for Bun.
- [Customising the server](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/customising-the-server.md): `createServer()`, and the escape hatches.
- [The document](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/document.md): the CSP nonce in the root, `InlineScript` for a theme's boot script with no flash, `CspNonceMeta`, and the entry.
- [Typing the loaders](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/typing-the-loaders.md): `Register`, and the app's own context keys.
- [The security headers](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/csp-nonce.md) (pages and assets, the nonce), [Beside the pages](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/beside-the-pages.md) (middlewares, routes, WebSockets, the client's files), [OpenAPI](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/openapi.md), [Testing](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/testing.md) and [Deploying](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/deploying.md), with Docker.
- [Installable and offline](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/pwa.md): what the subpaths hold, the worker's contract, the worker, what it caches, the offline page, building the worker with `alxia()` or `buildWorker`, the hooks in React, registering the worker and offering an update, serving the worker's script, the web app manifest, and clearing at sign-out.
- [Trusted Web Activity](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/twa.md): serving `/.well-known/assetlinks.json` from config, the fingerprints it takes and how they are validated, no route without config, and building the signed Android app with `twa`.
- [An API's refusals](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/errors.md): what `/errors` holds, recognising an API error, the request id, the page a request is for, the catalogue store, the form checks in the API's words, the provider, wording a refusal, loaders and the error page, actions, JSON actions and CSRF, and keeping the catalogue fresh.
- [A BFF session](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/session.md): redirects that stay on the site, the cookies, the sign-in route, the second factor, the viewer and sign-out, the step-up, and the pages a mail's link opens.
- [A fetcher's fresh answer](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/fetcher.md): `useFetcherAnswer`: a handler called once per new answer of a keyed fetcher, not for the data it held at mount; `useFetcherDone`: a callback once when a write is done; `useFetcherPromise`: one submission's answer as a Promise; `useDebouncedFetcher`: a resource route loaded for what is typed; `useVisibleInterval` and `useVisibleRevalidation`: a callback or a revalidation on an interval while the page is visible.
- [Lists whose state is the URL](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/lists.md): `useSearchChange`, `useSameRouteLoading`, `usePagedRows`, `connectionPage`, `nodesOf`: a search that drops the cursor, a skeleton for the same page reloading, a load-more button, numbered pages over a cursor connection, a connection's nodes.
- [Focus and fade on navigation](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/navigation.md): `useFocusOnNavigate`, `useRouteTransition`: focus on the page heading after a client navigation, a fade only when the pathname changes.
- [The consent screen of an OAuth server](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/oauth.md): `oauthConsent`, a loader and an action over the janus-oauth GraphQL, and `useConsent`: the decision, the step-up replay and the callback.
- [MCP and OAuth through the BFF](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/mcp.md): `mcpRelay`, the paths it relays, what it strips and sets on each side, the body limits and the errors.
- [A user's API keys](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/api-keys.md): `apiKeys`, a list, a creation whose secret shows once and a revocation, with the step-up replayed by the page.
- [Subscriptions for a BFF](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/subscriptions.md): exposing a GraphQL subscription to the browser through a resource route: the allow-list, the session's bearer, the headers, the heartbeat, abort and rate limits.
- [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md): each message, and the traps that print none.
- [Roadmap](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/roadmap.md): what is coming, and what is not planned.
- [Example](https://github.com/softistx/alxia/tree/develop/examples/react-router): the official template, these four changes, then an `app/server.ts` with a session, an `/api`, secure headers with a nonce and a streamed page.
- [Recipes](https://github.com/softistx/alxia/blob/develop/docs/recipes/README.md): [Deploy with Docker](https://github.com/softistx/alxia/blob/develop/docs/recipes/deploying.md), [Health checks and graceful shutdown](https://github.com/softistx/alxia/blob/develop/docs/recipes/health-and-shutdown.md).
