---
'@alxia/react-router': patch
---

`links.spendToken` keeps the wait of a throttled spend: an API refusal whose code is `codes.mailThrottled` (one code or a list, as for `requestLink`) stays on the page as a 429 with `throttled: true` and `retryAfter` (from `retryAfterOf(error)`, when the API gives it), so `answerOf(spent)` answers what `useLinkPost()` reads. `Spent`'s refusal is the new exported `SpentRefusal` type (`FormErrors` plus `throttled?` and `retryAfter?`).
