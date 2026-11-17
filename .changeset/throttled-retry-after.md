---
'@alxia/react-router': minor
---

`signInFlow`'s `signInStep` carries the wait of a throttled refusal (`reason: 'throttled'`) in its stayed answer: `throttled: true` and `retryAfter` (seconds, when the API gives them) beside `formError`, so a verification-code field can lock Confirm for the wait. Additive: `codeRefusal` still returns a string, and `SignInFormError` gains two optional members.
