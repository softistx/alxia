---
"@softistx/alxia-react-router": minor
---

The service worker precaches the app shell by default (`precacheRoutes: 'shell'`: the manifest, the client entry and the root stylesheets, plus the offline page and your fonts), not every route's code. A real app precached about 390 files (about 10 MB) and its worker stayed "installing" for 15 to 30 seconds; route chunks are now cached the first time they load. Pass `precacheRoutes: 'all'` to keep the old list. New: `maxPrecacheBytes` (4 MiB by default) fails the build past a cap, `precacheFiles` precaches files such as the manifest icons, and a directory such as `/assets/icons/` is never listed.
