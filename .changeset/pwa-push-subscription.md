---
'@softistx/alxia-react-router': minor
---

Adds `usePushSubscription()` and `usePushStatus()` to `/pwa/react`: the page's side of Web Push. `status` is `available | asking | granted | denied | install-required | unsupported`; `subscribe(vapidPublicKey)` asks for permission only inside the call and returns the subscription's `toJSON()`, `unsubscribe()` returns the endpoint, and nothing prompts on mount or touches `window` while rendering.

Every hook on the page reads one shared state, re-read when the permission changes or the page becomes visible. `subscribe` checks that a service worker is registered before it prompts, shares an in-flight call, and replaces a subscription made with another VAPID key (the old endpoint is in `replaced`); on a browser without Web Push both calls resolve `null`.
