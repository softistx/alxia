---
'@alxia/react-router': minor
---

Add `@alxia/react-router/subscription/react`: `useLiveSubscription(document, variables, { keyOf, versionOf, onChange, revalidate })`, the browser side of `createSubscriptionProxy`. It reconnects with a growing wait (1 s to 30 s), stops on a 401 or another 4xx, honours a 429's `retryAfter`, drops events older than the highest version seen per key, reads the page again (debounced) after each reopen, and returns `{ status, retry, revalidate }`. Without `versionOf` and `revalidate` it is a reconnect-only mode for streams that carry the whole state. The rules (`createLiveController`, `classifyEnd`, `backoffDelay`, `createVersions`, `createRevalidateScheduler`) are exported too. New optional peer: `@nxgt/graphql-client` `^0.7.0`.
