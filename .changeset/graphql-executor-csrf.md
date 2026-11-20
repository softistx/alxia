---
"@alxia/graphql": minor
---

BREAKING: `graphqlExecutor()` resolves an aborted run instead of rejecting: `{ errors: [{ extensions: { code: 'OPERATION_ABORTED' } }] }`, with no `data`, whether the `signal` was aborted before the call or while it ran. Its errors are plain objects (`toJSON()`), with no JSON round trip. `graphqlClient()` from `@alxia/graphql/testing` now sends graxia's CSRF header, `x-graphql-csrf: 1`, on a `GET`, so consumers' specs pass with CSRF on.

Migration:

- Replace `await expect(execute(…, { signal })).rejects` and `try/catch` around an aborted call by a check of `result.errors?.[0]?.extensions?.code === 'OPERATION_ABORTED'`.
- A spec that put a CSRF header in `graphqlClient`'s `headers` can drop it. An app with its own `csrf.requireHeader` list passes `csrfHeader: 'x-my-app'`; `csrfHeader: false` sends none, to test the 403 `CSRF_HEADER_REQUIRED`.
