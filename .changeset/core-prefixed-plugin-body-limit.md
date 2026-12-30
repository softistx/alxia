---
'@softistx/alxia': patch
---

A plugin with a prefix of its own no longer gives its `bodyLimit()` to the host's routes declared after `plugin()`: the limit, and its early 413, stay with the plugin's routes, as a group's do. A plugin without a prefix is unchanged.
