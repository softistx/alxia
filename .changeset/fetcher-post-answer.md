---
"@softistx/alxia-react-router": minor
---

`useJsonFetcher(...).post(body)` now resolves with the action's parsed JSON answer (a refusal included), so `const answer = await fetcher.post(...)` works. It resolves with `undefined`, and never rejects, when a newer `post` replaced the call, the component unmounted or the action answered nothing; `fetcher.data` is still set and callers ignoring the result are unaffected. [#981](https://github.com/softistx/alxia/issues/981)
