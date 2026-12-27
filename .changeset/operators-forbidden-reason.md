---
'@softistx/alxia-operators': minor
---

A `FORBIDDEN` `OperatorError` now says why in `reason` (`ForbiddenReason`):
`not-operator`, `role` or `inactive` (an owner whose account can no longer sign
in). `code`, `status` and `message` are unchanged, and no read is added. The
reason is for the application's own mapping, such as 404 for `not-operator` and
403 otherwise: do not send it to the client.
