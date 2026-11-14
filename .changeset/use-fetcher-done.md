---
'@alxia/react-router': minor
---

New `useFetcherDone(fetcher, isDone, onDone)` in `@alxia/react-router/fetcher`: calls `onDone` once for each new fetcher answer that `isDone(data)` accepts, when the fetcher is idle. The data present at mount counts as handled, so a dialog or section that opens again does not react to a success it already handled. Replaces the guard hook each app wrote.
