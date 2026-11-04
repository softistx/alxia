---
'@alxia/react-router': minor
---

Add `useRevalidateOnFocus({ minHiddenMs, enabled })` to `@alxia/react-router/fetcher`: revalidates the route's loaders once when the page becomes visible or the window regains focus after being away for at least `minHiddenMs` (30 s by default), with no timer. A revalidation in flight is not doubled. Fixes #552.
