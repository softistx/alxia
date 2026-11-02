---
'@alxia/react-router': minor
---

Add a delay-only global bucket to `createSignInThrottle`: with `globalMode: 'delay'` and `maxDelayMs` (3 000 by default), `wait(key)` answers per key only and the new `globalDelay()` gives a delay in milliseconds that grows with the failures past `globalMax`, capped at `maxDelayMs`. Refusing every key stays the default ([#534](https://github.com/softistx/alxia/issues/534)).
