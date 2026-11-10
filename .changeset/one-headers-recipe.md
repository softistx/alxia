---
'@alxia/react-router': patch
---

Docs: one recipe for security headers. `pageHeaders` in `configure` for the pages, `secureHeaders` without a policy and without cache headers in `beforeAll` for the client's files (nosniff, CORP, HSTS); the customising-the-server and CSP nonce guides now agree, and the troubleshooting entry for headers missing on assets gives the fix.
