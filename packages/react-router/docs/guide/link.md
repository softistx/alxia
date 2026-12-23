# Links through React Router

A UI library that renders its links through a component of its own (a
`LinkComponentProvider`) hands that component an `href` and spreads every other
prop onto the anchor. React Router's `Link` takes `to`, so an app adapts it.
`@softistx/alxia-react-router/link` exports that adapter. `react` and `react-router` are
its only imports, and it renders on the server.

```tsx
// app/root.tsx
import { RouterLink } from '@softistx/alxia-react-router/link';

export default function App() {
	return (
		<LinkComponentProvider component={RouterLink}>
			<Outlet />
		</LinkComponentProvider>
	);
}
```

## What it does

- `href` (or `to`, React Router's own name, never both) is the destination: a
  string or a `To` object.
- An external target (`https://…`, `mailto:`, `//host`) renders a plain anchor with that `href`; React Router's `Link` already handles it.
- `className`, `children`, `ref`, `aria-*`, `target` and every other anchor prop
  reach the `<a>`.
- `Link`'s own props (`replace`, `prefetch`, `reloadDocument`, `state`, ...) still
  apply, so a link can opt out of client-side navigation.
- `prefetch` is `"intent"` unless given, where React Router's own `Link` has
  `"none"`.

`RouterLinkProps` is the type of its props, for a wrapper of your own.

## Prefetch on intent

A pointer resting on a link (100 ms), a focus or a touch asks for the next
page's code and data, before the click. A link that leaves the router
(`reloadDocument`, `download`, another `target`, an external target) gets
`"none"`.

The data is a real `GET` of each matched loader, sent with
`Sec-Purpose: prefetch`, or the legacy `Purpose: prefetch` by an older
browser. Give `prefetch="none"` to a link whose `GET` does something:

```tsx
<RouterLink href="/sign-out" prefetch="none">Sign out</RouterLink>
```

- **Sign-in and resource routes.** The `start` route of `clavixRoutes` and the
  sign-in route of `oidcRoutes` answer a prefetch `503` and start nothing. A
  route of your own that acts on a `GET` checks `isPrefetch(request)`, and its
  links say `prefetch="none"`.
- **A document.** `isPrefetch` reads `Sec-Purpose` on every request, and the
  legacy `Purpose` only on a `.data` request. Safari sends `Purpose: prefetch`
  on a document it preloads and then shows, so that one refreshes the session
  and starts a sign-in as a click does.
- **The session.** `oidcClient` never refreshes on a prefetch: a browser drops
  a prefetch the pointer leaves, its `Set-Cookie` with it, and a rotated
  refresh token would be lost. With a token that has ended, the prefetch fails
  and the click refreshes. A session library of your own that rotates a token
  on a `GET` must do the same.
- **Load.** A long list of links under a moving pointer runs their loaders, at
  most one per link rested on. Give such a list `prefetch="none"` when the
  loader is costly.

## The answer the click reuses

A prefetched answer with no freshness of its own is asked again by the click,
so `createServer()` mounts `prefetchCache()`: a `200` `.data` answer to a
prefetch is sent `private, max-age=5` with `Vary: Cookie, Referer`. Never one
that sets a cookie, redirects, fails, carries a `Cache-Control` of its route (a
`headers` export) or is for the page the user is on. Only the page that
prefetched it reads it back, so a `revalidate()` after the navigation asks the
server.

The `Referer` is needed: under a `no-referrer` policy, the default of
`secureHeaders()`, nothing is reused. `pageHeaders()` sends
`strict-origin-when-cross-origin`, which does; `referrerPolicy: 'same-origin'`
does too.

What ends it before the five seconds: every `POST`, `PUT`, `PATCH` or `DELETE`
a browser sends to this server is answered with a new `__alxia_data` cookie
(`HttpOnly`, no data in it), so nothing prefetched before it is read, after an
action or in another tab. A sign-in or a sign-out changes the cookie too.

What can be five seconds old: a change made by someone else, by a job, by a
`GET`, or by a request the browser sent to another server or over a WebSocket.
A policy that sends the origin alone (`strict-origin`, `origin`) tells no page
from another: a `revalidate()` may then read what was prefetched for it.

`createServer({ prefetchCache: false })` turns it off. An app that calls
`reactRouter()` itself has it by mounting it first:

```ts
import { prefetchCache, reactRouter } from '@softistx/alxia-react-router';

app.use(prefetchCache());
```

Chromium reuses such an answer. Safari does not prefetch a `<link>`, so it
loads on the click as before.

## The root loader on each navigation

React Router runs every matched loader again on a navigation that changes the
URL, the root's included, so a prefetch asks for the root's data too. A root
whose data does not depend on the page can keep it:

```ts
// app/root.tsx
import type { ShouldRevalidateFunctionArgs } from 'react-router';

export function shouldRevalidate({
	currentUrl,
	nextUrl,
	formMethod,
	defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
	// After an action, and on `revalidate()` of the same URL: load again.
	if (formMethod !== undefined && formMethod !== 'GET') return defaultShouldRevalidate;
	if (currentUrl.href === nextUrl.href) return defaultShouldRevalidate;
	// A plain navigation keeps what the root has.
	return false;
}
```

What the page then shows is as old as the last load, action or `revalidate()`:

- a counter or a badge in the header does not move as the user navigates;
- a change made elsewhere (another tab, another person, an expired session) is
  not seen by the root: each page's own loader must still guard itself;
- data that depends on the URL (a tenant in the path, `?lang=`) must be
  compared too, and return `defaultShouldRevalidate` when it changes.

Leave it out where the root decides who may see the page.
