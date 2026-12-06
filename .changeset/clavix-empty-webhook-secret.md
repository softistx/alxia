---
'@softistx/alxia-clavix': patch
---

`clavixEnv()` and `clavixEnvShape()` no longer refuse an empty or whitespace-only `CLAVIX_WEBHOOK_SECRET_FILE`: it counts as unset (`webhookSecretFile` is `undefined`, webhooks off) and logs one warning naming the variable and the path, never the content. An API that mounts an empty placeholder before its webhook is provisioned no longer crash-loops at start-up. A missing file, a directory or a loose mode are still refused, and the client and machine secret files stay strict.
