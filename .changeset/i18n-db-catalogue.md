---
'@alxia/i18n': minor
---

DB-backed catalogue helpers, so apps can delete their local copies: `defineCodes(area, slugs)` (`<area>.errors.<slug>` literals with their union type), `catalogueOf(rows, language)` and `resolveCatalogue(rows, [own, fallback])` (the message tree from `{ key, language, text }` rows, the chain, `messages(codes)` and a `version` that is the first 32 hex characters of the SHA-256 of key-sorted JSON, stable across key order, instances and restarts), migration seeds over a two-method `TextStore` (`seedsOf`, `upsertTexts`, `removeTexts` for codes a migration created, `restoreTexts` for a rewording) and the load-time `assertCoverage(codes, fallbackTree, { onMissing })`. No database client is a dependency. `has(catalogue, key)` and `messageAt(catalogue, key)` are now exported. `seedsOf` refuses language-first texts (`{ en: { … } }`), which the `Texts` type also rejects.
