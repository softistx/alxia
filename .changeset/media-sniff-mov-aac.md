---
'@alxia/media': minor
---

`sniff` knows `video/quicktime` and `audio/aac` (softistx/alxia#658). `video/quicktime` is an ISO base media file whose `ftyp` brand is `qt  ` (an iPhone `.mov`); `audio/aac` is a raw ADTS stream (sync word `0xFFF`, layer bits `00`, which keeps MP3 frames out). A kind that lists either type now passes the `defineMediaKind` signature check and accepts real files with `sniff` on, instead of needing `sniff: 'known'` or `false`. A file whose first bytes are not those is refused 415 as for the other types.
