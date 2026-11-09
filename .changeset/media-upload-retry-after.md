---
'@alxia/react-router': minor
---

`MediaUploadError` carries `retryAfter`, the seconds the refusal's `Retry-After` header asks to wait (whole seconds or an HTTP date, `undefined` when absent or invalid), so a page can word a 429 wait (softistx/alxia#647).
