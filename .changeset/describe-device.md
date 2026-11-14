---
'@alxia/core': minor
---

New `describeDevice(ua: string | null): string | null`: a User-Agent as words a person reads, `'Chrome on macOS'`. Browsers are tried in the order Edge, Opera, Firefox (also `FxiOS`), Chrome (also `CriOS`), Safari; systems are Windows, iOS, Android, macOS, ChromeOS, Linux. The browser or the system alone when only one is known, `null` for an empty agent, the first 40 characters of an unknown one.
