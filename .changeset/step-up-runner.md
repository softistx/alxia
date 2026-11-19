---
'@alxia/react-router': minor
---

Add `useStepUpRunner` to `@alxia/react-router/session/react`: `run(request)` posts a sensitive action and resolves with its outcome or `'cancelled'`, opens the step-up when the answer asks for it and replays the same request once confirmed, and a cancelled dialog or a newer `run` resolves the pending run as `'cancelled'`.
