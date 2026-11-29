---
"@softistx/alxia-graphql": minor
"@softistx/alxia-create": minor
---

Admit `@softistx/graxia` `^0.20.0` and `@softistx/graxia-graphiql` `^0.5.0` as peers (now `^0.18.0 || ^0.19.0 || ^0.20.0` and `^0.4.0 || ^0.5.0`; graxia 0.16 and 0.17 are dropped). Nothing in alxia-graphql changes: graxia 0.20 only makes `createRouter` stricter, which it does not use, and graxia-graphiql 0.5 moves to GraphiQL 6, whose page policy carries `worker-src 'self'`. `@softistx/alxia-create`'s pinned peer ranges follow.

Consumers still on `@softistx/graxia` 0.16 or 0.17 bump to 0.18 or later.
