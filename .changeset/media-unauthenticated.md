---
'@alxia/media': minor
---

Add the `unauthenticated` refusal (401) to `MediaRefusalCode` and `MEDIA_REFUSAL_STATUS` (softistx/alxia#640). A guard that sees no viewer answers `{ code: 'unauthenticated' }` from `authorizeWrite`, `authorizeRead` or `authorizeDelete`; a `MediaDenial` may leave `status` out for a code the package has. Additive: `false` still answers 403 (404 for a read), and a code of your own still needs its `status`.
