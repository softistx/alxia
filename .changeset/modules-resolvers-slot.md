---
'@alxia/modules': minor
---

Type `resolvers` through a new `resolvers` slot on `Register`, and add `resolversOf(modules)`. A host registers its resolver map type once (for example graxia's `Resolvers<Ctx>`), and `resolversOf(modules)` returns it as an array that `createSchema()({ typeDefs, resolvers })` accepts with no cast, while `@alxia/modules` stays free of a `@graxia/core` dependency. Unregistered, `resolvers` keeps its open `Readonly<Record<string, unknown>>` type.
