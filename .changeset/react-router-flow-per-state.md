---
'@softistx/alxia-react-router': patch
---

Fix: two tabs signing in at once no longer break each other. Each sign-in has its own `__Host-<name>_flow_<hash>` cookie (three at most), and a callback with an unknown `state` clears none of them. `names.challenge` is now the prefix of these names; a sign-in begun before the upgrade still completes.
