---
'@softistx/alxia-react-router': minor
---

- `signInStep`'s `refused` may answer `{ message, fields }`: typed fields of
  your own (the tries left, a wait) join the stayed answer beside `formError`. They cannot name a key of
  `extra`, nor `formError`, `throttled` or `retryAfter`.
- `apiErrors.refusalResponse(error, rows, { language, fallbackStatus })` answers
  a resource route's coded refusal: the row's code, `down` or `failed`.
- `useFetcherPromise` takes `settleOn: 'answer'`, which settles on the action's
  answer before the loaders revalidate, so a row's own delete is heard.
