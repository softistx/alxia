---
'@softistx/alxia-clavix': minor
---

The machine client's `user()` (and `createUser`, `disableUser`, `enableUser`) now returns the profile: `givenName`, `familyName`, `locale` and `picture` (an absolute URL or `null`) on `ClavixTenantUser`. The webhook receiver types `user.profileUpdated` (its changed field names in `event.fields`), `user.avatarChanged` and `user.avatarRemoved`, so an app can refresh its copy of the profile when it changes. These events are not status events: `order` ignores them. The docs gain a recipe for keeping the app's copy current and serving the picture through the app's own `/media` route.
