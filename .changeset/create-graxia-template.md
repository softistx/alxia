---
"@alxia/create": minor
---

The `graphql` template runs on `@graxia/core` and graphql 17 in place of GraphQL Yoga: `createSchema<Context, Resolvers>()({ typeDefs, resolvers })` and `createPubSub` come from `@graxia/core`, its dependencies are `graphql` `^17.1.0` and `@graxia/core` `^0.7.0`, and `graphql-yoga` is gone. `PEER_RANGES` moves `graphql` to `^17.1.0`, adds `@graxia/core` and drops `graphql-yoga`, so a new project is written within them.
