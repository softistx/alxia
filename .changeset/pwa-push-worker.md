---
'@softistx/alxia-react-router': minor
---

Adds `handlePush` and `handleNotificationClick` to `/pwa/worker`, and `startWorker({ push: true })` (or `push: { fallbackTitle, icon, badge }`) to register them. A push shows its `{ title, body?, url?, tag? }` payload, or a generic title when there is none; a click focuses or opens a same-origin `url` and refuses a cross-origin one. Off by default: a worker without `push` is unchanged.
