---
'@alxia/react-router': minor
---

Add `createSignInThrottle` to `@alxia/react-router/session`: a per-process failed-attempt throttle for a password sign-in (`wait`, `fail`, `clear` per key within a window, a bounded number of keys, a global bucket that delays rather than locks, and `verify`, which holds password hashing to a small concurrency and refuses past a short queue) ([#526](https://github.com/softistx/alxia/issues/526)).
