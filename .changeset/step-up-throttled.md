---
'@alxia/react-router': minor
---

The step-up reads a throttled code refusal. `stepUpSteps().confirm` (and `route`) answers `error: 'throttled'` with `retryAfter` (seconds) for a refusal whose `extensions.reason` is `'throttled'` (also read in `params`), beside the existing 429 path, and leaves `attemptsLeft` out of it. **Breaking (0.x minor):** `attemptsLeft: 0` with no `reason` is a spent challenge for every factor, answered `error: 'expired'` (ask for a new code); an app or recovery code with no try left used to answer `invalid` with `locked: true`. `locked` stays in `StepUpConfirmAnswer`, `StepUpState` and `StepUpProps` but is always `false`; the `locked` wording of `stepUpSteps` and the `via` option of `confirm` are no longer read (`@deprecated`). `attemptsLeft === 0` alone is never a timed lockout. `request` also answers `throttled` with `retryAfter` for `extensions.reason === 'throttled'`, beside a 429 and `MAIL_THROTTLED`. Fixes #589.
