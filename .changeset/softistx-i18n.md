---
'@alxia/i18n': minor
---

Peer `@softistx/i18n` `^3.2.0` instead of `@nxgt/i18n` `^3.0.0`: the package moved to the private `@softistx` scope on GitHub Packages, and `@nxgt/i18n` gets no new version. Replace `@nxgt/i18n` by `@softistx/i18n` in your `package.json` and imports. Remove `@nxgt/i18n` and bump every package that peers the core together, or two copies coexist and do not share catalogue state. `@softistx/i18n` needs a `bunfig.toml` scope entry for GitHub Packages and a token with `read:packages`.
