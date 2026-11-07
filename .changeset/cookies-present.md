---
'@alxia/react-router': minor
---

`sessionCookies` gains `present(request)`: whether the request carries the session cookie at all, readable or not. A guest page that skips `requireViewer` can now clear a malformed session cookie with `destroy()`, where `read` and `token` return `null` for both an absent cookie and an unreadable one.
