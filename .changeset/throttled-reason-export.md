---
'@alxia/react-router': minor
---

`@alxia/react-router/errors` exports `isThrottledReason(error)`, true for a refusal whose `reason` is `'throttled'`, so an app's `refused` callback no longer matches the raw reason string. `attemptsLeftOf` now answers `undefined` for a throttled refusal, even one that carries `attemptsLeft: 0`: a rate limit spends no try, so a challenge that is only throttled is not read as spent.
