---
'@alxia/react-router': minor
---

`useLinkPost` posts to another route's action: `useLinkPost({ action: '/auth/resend' })` fixes the target for the hook, and `send(body, { action })` overrides it for one call (like `useJsonFetcher`'s `post(body, to)`). A component rendered on every page, such as a shell banner, now resolves the same `LinkRefusal` as a page form instead of keeping a hand-written fetcher. New exported `LinkPostOptions` type. Without an action the post still goes to the page's own.
