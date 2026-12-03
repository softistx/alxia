---
"@softistx/alxia-clavix": minor
---

The machine client reads a user and enables one again. `user({ id } | { email })` answers the tenant user, or `null` when there is none; `enableUser(id)` mirrors `disableUser`. The token request still asks for `clavix:users` by default; the new `scope` option adds the read (`scope: CLAVIX_MACHINE_SCOPE` once the client holds `clavix:users.read`). `CLAVIX_USERS_READ_SCOPE` and `CLAVIX_MACHINE_SCOPE` are exported.
