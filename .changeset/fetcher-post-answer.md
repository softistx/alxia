---
"@softistx/alxia-react-router": minor
---

`useJsonFetcher(...).post(body)` now resolves with the action's parsed JSON answer (a refusal included), so `const answer = await fetcher.post(...)` works. Its type changes from `Promise<void>` to `Promise<Answer | undefined>` (a caller that typed `post` as returning `Promise<void>` no longer compiles and must widen it). It settles once the fetcher is idle again, and resolves with `undefined` when a newer `post` replaced the call, the component unmounted or the action answered nothing; a `submit` that throws still rejects. `fetcher.data` is still set and callers ignoring the result are unaffected. [#981](https://github.com/softistx/alxia/issues/981)
