---
"@alxia/react-router": patch
---

Develops and tests against `@softistx/janus` 0.56. `signInFlow` and the token-page helpers offer no magic-link sign-in of their own, so nothing changes for an app that disables it (`janus({ magicLink: { enabled: false } })`).
