---
'@softistx/alxia-react-router': patch
---

Fix: requests sharing one failed discovery, key fetch or refresh no longer share its `OidcError`. Each request throws its own, with its own `headers` and `next`, so one visitor's cookie or return path can no longer reach another's answer.
