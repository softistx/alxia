---
'@alxia/react-router': minor
---

Add `@alxia/react-router/media/client`: `uploadMedia(kind, file, { onProgress, signal, basePath, headers })`, the page's side of the media relay. It sends the raw file with `PUT /media/<kind>` on `XMLHttpRequest`, so `onProgress` gets 0 to 100 while the body goes up; aborting the `signal` cancels the request; it resolves `{ key, contentType, size }` and rejects with a `MediaUploadError` carrying `status`, `code` and a `reason` (`unauthenticated`, `forbidden`, `length_required`, `too_large`, `type_refused`, `rate_limited`, `unavailable`, `timeout`, `failed`, `network`, `invalid_response`, `aborted`). It imports nothing, so it is safe in the client bundle. Fits `onUpload(file, onProgress, signal)` of an upload field.
