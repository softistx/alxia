---
'@alxia/react-router': minor
---

Add `useFetcherPromise` to `@alxia/react-router/fetcher`: `run(submit)` returns a Promise settled by the fetcher's next new answer, rejected with an `Error` when your `refusal(answer)` returns a message, for a confirm dialog that stays open on a refusal ([#522](https://github.com/softistx/alxia/issues/522)).
