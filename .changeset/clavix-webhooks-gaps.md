---
'@softistx/alxia-clavix': minor
---

Webhook receiver follow-ups. With `order`, a `user.disabled` or `user.enabled` without a valid `timestamp` is a 400. `secretFile` is read on the first request, not at construction: a 503 with `retry-after` while it is missing, empty or a directory, a 500 when it is unsafe or malformed (an inline `secret` is still checked at construction). A handled `user.deleted` is recorded as terminal in the `StatusOrderStore` with `setAt(sub, DELETED_AT)` (new export), so a late status event is skipped; the port is unchanged, so a custom store that keeps the later instant needs nothing. New optional `unlinked(event)` hook, called on a `user.deleted` whose `sub` `resolve` answered `null` for. Behaviour change: a `secretFile` problem no longer throws at construction.
