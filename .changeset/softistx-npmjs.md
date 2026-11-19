---
"@alxia/i18n": patch
"@alxia/janus": patch
"@alxia/media": patch
"@alxia/telemetry": patch
---

Move the `@softistx/*` peer ranges to versions published on npmjs (`i18n ^3.2.1`, `s3 ^0.13.1`, `janus` up to `<0.77.0`; the peers `image ^0.5.0 || ^0.6.0` and `telemetry ^0.3.0 || ^0.4.0` widen, with the devDependencies on `image 0.6.1` and `telemetry 0.4.x`); `@softistx/*` installs from npmjs with no scope entry or token.
