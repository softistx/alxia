---
'@alxia/react-router': minor
---

`@alxia/react-router/lists` adds `nodesOf(connection)`, the nodes of a GraphQL connection's `edges { node }` in order as a new array: `[]` for a `null` or `undefined` connection or `edges`, a `null` edge or node skipped, the node type inferred from the connection (`EdgesConnection`).
