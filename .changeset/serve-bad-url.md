---
'@softistx/alxia': patch
---

Answer `400 Bad Request` when Bun hands `serve()` a request whose URL is not absolute (an HTTP/1.0 request with no `Host`, or a `Host` that carries userinfo), instead of throwing `TypeError: Invalid URL` and answering 500.
