---
'@softistx/alxia-react-router': patch
---

"Later" on the update notice dismisses only the version on offer. A newer waiting version, or a resume (`visibilitychange`) 30 minutes or more after "Later", shows the notice again; the session-wide `alxia.update-later` flag is gone. `createUpdateNotice`'s `storage` and `key` arguments, `sessionStore`, `UPDATE_LATER_KEY` and `NoticeStorage` are deprecated no-ops; a third `options` argument takes `{ now, target, resumeAfterMs }`.
