---
'@softistx/alxia-react-router': minor
---

`usePushSubscription()` exposes `applicationServerKey`, the VAPID key the browser's current subscription was made with (base64url, `null` when there is none or the browser does not expose it), and `/pwa/react` exports `compareVapidKeys()` (`'same' | 'other' | 'unknown'`), so a page can tell on mount that the server's key changed. `status` and `subscribe()` are unchanged.
