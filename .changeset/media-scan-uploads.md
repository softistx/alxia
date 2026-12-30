---
'@softistx/alxia-media': minor
---

A kind takes `scan`: each upload is scanned for malware before its key is
answered, by a scanner you give (any `MediaScanner`; `@softistx/scan` fits, and
nothing depends on it). An infected upload is refused `422 infected` and removed.
When the scanner cannot answer, the upload is refused `503 unavailable` or, with
`onUnavailable: 'accept'`, stored as `scan: 'pending'`. A file it cannot look
inside is accepted as `unscannable`, or refused with `onUnscannable: 'refuse'`.
The answer of the upload carries `scan`, and `scanned` gets the outcome with the
key. Two refusal codes are new, `infected` and `unscannable`. The `@softistx/s3`
peer now also accepts `^0.14.0`.

A virus scanner mostly finds known threats: keep serving untrusted files as
downloads of a safe type.
