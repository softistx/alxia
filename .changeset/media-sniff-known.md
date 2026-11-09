---
'@alxia/media': minor
---

Add `sniff: 'known'` to `defineMediaKind`: the types with a known signature keep their first-bytes check and the other types in `accept` (docx, xlsx, ...) are taken as declared, so a kind mixing PDF and office files no longer has to drop the check for all.
