---
'@alxia/media': minor
---

`withImageRendition({ keyExtension: true })` (softistx/alxia#646): the renditions are stored, read and deleted at `<prefix>/<kind>/<key>/<size>.<ext>` (`256.webp`, `256.png`), the extension being the rendition's format, so an app can adopt the package over a bucket that already keeps its renditions that way. The URL stays `/<key>/<size>` and the original's key is unchanged. Behaviour is unchanged unless it is set. A custom `renditions` can set `keyExtension: 'webp'` itself, and `mediaPlace(kind, prefix, extension)` takes the extension as a third argument.
