---
'@alxia/react-router': minor
---

New `useLinkFragment({ drop? })` in `@alxia/react-router/session/react`, the fragment twin of `useLinkParam` for a mail link whose code travels after the `#` (`/accept#<code>`, which never reaches a server, a log or a `Referer`). It returns the decoded fragment, read once: `undefined` until the page has hydrated, `null` when absent or empty. `drop: true` removes it from the address bar with `history.replaceState` (history state, path and query kept), and the value survives React Strict Mode's second effect run. Renders on the server. Additive; `LinkFragmentOptions` is exported. Fixes [#812](https://github.com/softistx/alxia/issues/812).
