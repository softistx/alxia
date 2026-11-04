---
"@alxia/graphql": minor
---

Add `graphqlExecutor(options)`, which runs a query or a mutation in process through the same Yoga setup as `graphql()` (plugins, `maxTokens`, `maxNesting`, the parse cache, error masking) with a server context the caller gives, for an MCP tool or a job.
