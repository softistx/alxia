---
'@softistx/alxia-react-router': patch
---

Under `react-router dev`, `alxia()` now inlines `/clavix/react` as it does
`/entry` and `/document`. In an app that inlines `@softistx/material`
(`ssr.noExternal`), the external `/clavix/react` imported a second copy of it,
whose contexts the app's providers did not fill: `ClavixNoticeAlert` and
`ManagedIdentityCard` rendered with material's defaults on the server, and
React reported a hydration mismatch. An `ssr.noExternal` entry for
`@softistx/alxia-react-router` added to work around it can be removed.
