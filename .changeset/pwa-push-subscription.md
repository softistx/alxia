---
'@softistx/alxia-react-router': minor
---

Adds `usePushSubscription()` and `usePushStatus()` to `/pwa/react`: the page's side of Web Push. `status` is `available | asking | granted | denied | install-required | unsupported`; `subscribe(vapidPublicKey)` asks for permission only inside the call and returns the subscription's `toJSON()`, `unsubscribe()` returns the endpoint, and nothing prompts on mount or touches `window` while rendering.
