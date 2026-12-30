---
'@softistx/alxia': minor
---

A plugin with a prefix of its own no longer gives its `bodyLimit()` to the host's routes declared after `plugin()`: the limit, and its early 413, stay with the plugin's routes, as a group's do. A plugin without a prefix is unchanged.

**It can change your app**: a host route declared after such a plugin, with no limit of its own, may become unbounded. Call `app.bodyLimit()` on the host. See "Upgrading", 0.30.0.
