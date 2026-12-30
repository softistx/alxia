---
'@softistx/alxia-create': patch
---

The `product` template writes a root `bunfig.toml` with `[run] bun = true`, as the other templates do, so its scripts run on Bun even where node is installed.
