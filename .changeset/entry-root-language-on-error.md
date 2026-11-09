---
'@alxia/react-router': patch
---

Fix the error page of a gated route losing the request's language. When a route's middleware throws, React Router skips every loader and renders the root's error boundary, so the root's `{ language }` loader data was missing and the page came out in the fallback language. `@alxia/react-router/entry` now puts `{ language }` (read from alxia's context, set by `@alxia/language`) in the root's data for the server render, never over a root loader that ran (even one that returned `null`), and `createEntry({ rootData })` gives the root other data. In the browser, `pageLanguage` reads `<html lang>` when it has seen no language yet, so the client keeps the server's language (single-page builds included). Read the root's data with `useMatches()` in `Layout`, since `useRouteLoaderData('root')` is `undefined` there.
