---
'@softistx/alxia-react-router': minor
---

Add `@softistx/alxia-react-router/clavix/react`: `ClavixNoticeAlert` (the sign-in page's notice as a material `Alert`, with the copyable support reference and the « also sign out of Clavix » link), `clavixNoticeReferenceOf` (for `AuthCard`'s `noticeReference`) and `ManagedIdentityCard` (the account page's read-only identity with a tonal « Manage in Clavix » link), on `@softistx/material` 3.357.0 or later, an optional peer. `/clavix` also exports `clavixAccountUrl(issuer)` (`<issuer>/account`, or `null` for a missing, invalid or non-http(s) issuer) and `clavixAccountMessages` (English and French), and stays free of React.
