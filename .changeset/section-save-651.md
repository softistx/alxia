---
'@alxia/react-router': minor
---

Add `useSectionSave` and `useRowSave` (`/fetcher`) and `sectionAction` (`/errors`): save one section of a read-only record, or one row of a list, in place through the route's action. The action answers `{ ok: true, intent }` or the refusal (field errors, `stale`, status); the headless hook posts the values as JSON with the `intent`, ignores another section's answer, sets and focuses field refusals, returns a stale `notice` with a reload (revalidate, then refill the form) and resets the form from the record on success. The stale check and the field mapping are the app's parameters. Fixes [#651](https://github.com/softistx/alxia/issues/651).
