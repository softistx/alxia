---
"@alxia/graphql": patch
---

The default IDE follows the app's dev flag: GraphiQL is served when `alxia({ dev })` is on, else under `NODE_ENV=development`, read for each request. `alxia({ dev: false })` now serves no page under `NODE_ENV=development`, and `alxia({ dev: true })` serves it under `NODE_ENV=production`. `ide: 'graphiql'`, `ide: 'apollo-sandbox'`, `ide: false` and `graphiql: false` are unchanged. `SandboxOptions.pollForSchemaUpdates` is removed: it never reached Apollo Sandbox.
