---
'@softistx/alxia-react-router': minor
---

`accountPictureRelay` takes an optional `send(upstream, source) => Promise<Response>` in place of `signRequest` + `fetch`, for a sender that signs by method and URL, performs the fetch itself and retries on a DPoP nonce challenge. Exactly one of `signRequest` and `send` is required (a union: passing both or neither is a compile error); existing callers are unchanged.
