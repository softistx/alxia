---
'@alxia/react-router': minor
---

`useStepUpRunner`: `post` may return a promise of the outcome, which settles `run()`; an error thrown by `post` (sync or async, replay included) now rejects `run()` instead of resolving `'cancelled'`; a run replaced by another settles with its own promise's outcome and never takes the next run's answer; `dismissNotice()` clears `confirmedNotice` without a new run (also on `useStepUpReplay`). Fixes #842.
