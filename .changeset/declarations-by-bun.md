---
'@softistx/alxia': patch
'@softistx/alxia-access': patch
'@softistx/alxia-cache': patch
'@softistx/alxia-clavix': patch
'@softistx/alxia-compress': patch
'@softistx/alxia-context-storage': patch
'@softistx/alxia-cors': patch
'@softistx/alxia-create': patch
'@softistx/alxia-di': patch
'@softistx/alxia-env': patch
'@softistx/alxia-events': patch
'@softistx/alxia-graphql': patch
'@softistx/alxia-i18n': patch
'@softistx/alxia-inquiry': patch
'@softistx/alxia-janus': patch
'@softistx/alxia-jwt': patch
'@softistx/alxia-language': patch
'@softistx/alxia-logger': patch
'@softistx/alxia-media': patch
'@softistx/alxia-modules': patch
'@softistx/alxia-openapi': patch
'@softistx/alxia-operators': patch
'@softistx/alxia-payix': patch
'@softistx/alxia-proxy': patch
'@softistx/alxia-rate-limit': patch
'@softistx/alxia-react-router': patch
'@softistx/alxia-records': patch
'@softistx/alxia-redis': patch
'@softistx/alxia-secure-headers': patch
'@softistx/alxia-telemetry': patch
'@softistx/alxia-tenancy': patch
'@softistx/alxia-zod': patch
---

The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
