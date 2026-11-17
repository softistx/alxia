---
'@alxia/react-router': minor
---

`signInFlow`'s `codeRefusal` words a throttled second-factor refusal. A refusal with `reason: 'throttled'` now answers "Too many tries, wait N min." (`retryAfter` rounded up to minutes), or "Try again later." when the API sent no `retryAfter`, instead of the invalid-code text. Word it with the new optional `throttled(minutes, language)` option of `signInFlow` (English and French by default). [#813](https://github.com/softistx/alxia/issues/813)
