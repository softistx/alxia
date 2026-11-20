---
"@alxia/create": minor
---

The `graphql` template runs on `@graxia/core` `^0.9.0` and graphql `^17.1.0` in place of GraphQL Yoga, and lists `@graxia/graphiql` `^0.2.3`, the required peer of `@alxia/graphql` that serves the IDE: `createSchema<Context, Resolvers>()({ typeDefs, resolvers })` and `createPubSub` come from `@graxia/core`, and `graphql-yoga` is gone. `PEER_RANGES` moves `graphql` to `^17.1.0`, adds `@graxia/core` and `@graxia/graphiql` and drops `graphql-yoga`, so a new project is written within them.
