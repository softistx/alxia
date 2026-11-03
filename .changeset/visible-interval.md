---
"@alxia/react-router": minor
---

Add `useVisibleInterval(callback, ms, { enabled?, runOnVisible? }?)` and `useVisibleRevalidation(ms, { enabled? }?)` to `@alxia/react-router/fetcher`: a callback, or a revalidation of the route's loaders, runs every `ms` only while the page is visible, and at once when a hidden page comes back after more than `ms`. Fixes #537.
