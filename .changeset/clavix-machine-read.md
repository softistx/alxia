---
"@softistx/alxia-clavix": minor
---

The machine client reads a user and enables one again. `user({ id } | { email })` answers the tenant user, or `null` when there is none; `enableUser(id)` mirrors `disableUser`. The token request now asks for `clavix:users clavix:users.read` by default, and the new `scope` option sets it (a client provisioned with only `clavix:users` passes `scope: 'clavix:users'`). `CLAVIX_USERS_READ_SCOPE` and `CLAVIX_MACHINE_SCOPE` are exported.
