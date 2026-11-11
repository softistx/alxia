---
'@alxia/react-router': minor
---

`help check` counts a cited layout route as covering the screens under it, as `useHelpFlows` already does at runtime, so a flow no longer has to list every leaf route. `FlatRoute` gains `ancestors`, the ids of the routes above it.
