---
'@alxia/react-router': minor
---

Add `problemError`, `ProblemError` and `isProblemErrorLike` to `@alxia/react-router/errors`: the typed error of a REST API's RFC 9457 problem reply (`status`, `title`, `detail`, built from `{ status, data }`, `Error <status>` on a non-problem body), recognised by `routeError` and `apiCallFailure` like a GraphQL refusal.
