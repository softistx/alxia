# A CSP nonce

This page covers a Content-Security-Policy without `'unsafe-inline'`: the
policy in `app/server.ts`, the nonce passed on in `app/entry.server.tsx`, and
why the nonce can stay loose.

React Router renders inline scripts: the hydration data, the module
loader, the scroll restoration, and with streaming one more per resolved
`<Await>`. A policy without `'unsafe-inline'` allows them only when each
carries the nonce the policy names. React Router writes it on every one of
them, and on its `modulepreload` links, when `entry.server.tsx` passes it
to `<ServerRouter nonce>` and to React's renderer
([React Router's security guide](https://reactrouter.com/how-to/security)).

`@softistx/alxia-secure-headers` makes the nonce. `pageHeaders` draws a fresh one per
request, adds it to the policy's `script-src`, and puts it on the context of
the routes after it, the catch-all included. It is `secureHeaders({ nonce:
true })` with a page policy.
`nonceOf(loadContext)` reads it in the entry.

## 1. The headers, in `app/server.ts`

Two places, because a request goes through `beforeAll`, then the client's
files (`build/client`), then `configure`, then the pages
([the layers](customising-the-server.md#by-hand)). A middleware in
`configure` never sees a file under `build/client`.

- **Pages, in `configure`**: `pageHeaders` writes the policy with a nonce per
  request and `Cache-Control: private, no-store`.
- **Assets, in `beforeAll`**: `secureHeaders` without a policy and without
  cache headers, so `/assets/*` and `public/` files get `nosniff`,
  `Cross-Origin-Resource-Policy: same-origin` and HSTS, and keep the
  `Cache-Control` the client's files are served with (`cacheControl` is off by
  default; never set it here, `no-store` would end the caching of `/assets`).

```ts
import { createServer } from '@softistx/alxia-react-router';
import { pageHeaders, secureHeaders } from '@softistx/alxia-secure-headers';

const production = process.env['NODE_ENV'] === 'production';

export default createServer({
	// the client's files: no CSP (a script file needs none), cache headers untouched
	beforeAll: (app) =>
		app.use(
			secureHeaders({
				contentSecurityPolicy: false,
				strictTransportSecurity: production
					? 'max-age=31536000; includeSubDomains'
					: false,
			}),
		),
	// the pages: the policy with a nonce, no-store
	configure: (app) => app.use(pageHeaders({ https: production })),
});
```

The `beforeAll` middleware runs around the pages too, but it only fills the
headers the route left unset: the pages keep the policy and the `no-store` that
`configure` sets, and gain the rest. Neither overrides the other. The package's own
spec asserts both (`server.spec.ts`): an asset answers `nosniff`, CORP and
HSTS with no policy and no `no-store`; a page answers a policy with a nonce
and `private, no-store`.

`pageHeaders` passes any `secureHeaders` option through, and `directives`
changes the policy (a list replaces the preset's):

```ts
configure: (app) =>
	app.use(
		pageHeaders({
			https: production,
			directives: { 'img-src': ["'self'", 'data:'] },
		}),
	),
```

`script-src` goes out as `script-src 'self' 'nonce-…' 'strict-dynamic'`, a new
value on every response. `connect-src 'self'` allows the single-fetch data
requests.

## 2. The nonce, in `app/entry.server.tsx`

React Router's template has no entry. The package's own passes the nonce to
`<ServerRouter>` and to React's renderer, and provides it to the page
(`useNonce()`, [the document](document.md)):

```tsx
// app/entry.server.tsx
export {
	handleRequest as default,
	streamTimeout,
} from '@softistx/alxia-react-router/entry';
```

It reads `nonceOf(loadContext)` by default; `createEntry({ nonce })`
takes another source ([the entry](document.md#the-entry)).

`<Scripts>` and `<ScrollRestoration>` fall back to the nonce `<ServerRouter
nonce>` put in React Router's framework context, so they need no `nonce` prop
with this entry. `<Links>` needs `<Links nonce={useNonce()} />`: it does not
suppress the hydration warning for its development critical-CSS `<style>`
([why](document.md#what-react-router-renders)). `useNonce()` also serves what
the app inserts itself: an `InlineScript`, a `CspNonceMeta`, any other script
or style.

### An entry of your own

An entry that is not the package's reveals React Router's, then adds an
import, the nonce in two places, and `DocumentNonce` around the router:

```sh
bunx react-router reveal entry.server
```

```diff
 // app/entry.server.tsx, as reveal writes it
 import { PassThrough } from "node:stream";

+import { nonceOf } from "@softistx/alxia-react-router";
+import { DocumentNonce } from "@softistx/alxia-react-router/document";
 import type { EntryContext, RouterContextProvider } from "react-router";
 …
     const { pipe, abort } = renderToPipeableStream(
-      <ServerRouter context={routerContext} url={request.url} />,
+      <DocumentNonce nonce={nonceOf(loadContext)}>
+        <ServerRouter context={routerContext} url={request.url} nonce={nonceOf(loadContext)} />
+      </DocumentNonce>,
       {
+        nonce: nonceOf(loadContext),
         [readyOption]() {
```

`loadContext` is the entry's fifth parameter, the `RouterContextProvider`
alxia hands React Router; the revealed file already declares it. With
`renderToReadableStream`, the web entry, the option is the same: `{ nonce:
nonceOf(loadContext), … }`.

That is all: under `react-router dev` and from the build, every `<script>`
of a page carries the nonce of its own response's policy, Vite's dev
scripts included.

## Never cache a nonced page publicly

A page with a nonce is made per response. A route's `headers` export must
never mark it `public` (or give it a `s-maxage`): a shared cache would hand
the same nonce to every visitor, and a nonce everyone knows protects nothing.

## How it stays loose

`nonceOf` reads `nonce` from alxia's context if it is a string, and
returns `undefined` otherwise: no middleware set one, or the request did not come
through alxia at all. `ServerRouter` and React then render no `nonce`
attribute. So:

- this package does not depend on `@softistx/alxia-secure-headers`, nor the reverse;
- the same `entry.server.tsx` serves an app with or without the policy;
- a nonce of your own works too, from any `derive` in `configure` that
  returns `{ nonce: string }`; the policy is then yours to write with it.

```ts
configure: (app) => app.derive(() => ({ nonce: myNonce() })),
```

Under `exactOptionalPropertyTypes`, spread it in only when there is one:
see [the troubleshooting entry](../troubleshooting.md#type---nonce-string--undefined--is-not-assignable-to-type-serverrouterprops-with-exactoptionalpropertytypes-true).
