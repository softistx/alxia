---
"@alxia/react-router": minor
---

`alxia()` adds hosts to Vite's `server.allowedHosts` and `preview.allowedHosts`: the new `allowedHosts` option and the comma-separated `DEV_ALLOWED_HOSTS` variable, for a dev tunnel on a public hostname. The app's own hosts are kept, `allowedHosts: true` stays `true`, and alxia never sets it.
