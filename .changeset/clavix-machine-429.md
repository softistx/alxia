---
'@softistx/alxia-clavix': patch
---

The machine client and `tokenSource` report a token endpoint answering 408 or 429, or the OAuth error `temporarily_unavailable` or `slow_down`, as `retryable`, so that a queue no longer drops the job. `reason` (`token_refused`), `code`, `status` and `retryAfterMs` are unchanged, and the other refusals stay final.
