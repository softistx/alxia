---
'@alxia/react-router': patch
---

`useFetcherPromise` no longer hangs when a submission ends, the fetcher idle again, without a new answer (the action answered `null`, `undefined` or the same data): the Promise now rejects with the new `FetcherPromiseNoAnswer`.
