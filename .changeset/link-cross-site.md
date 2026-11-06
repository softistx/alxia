---
'@alxia/react-router': minor
---

`socialRoutes().link` refuses a request whose `Sec-Fetch-Site` is `cross-site` or `same-site`, so a page on another site cannot start a provider link for a signed-in visitor through the `SameSite=Lax` session cookie. `same-origin`, `none` and a missing header go on. The refusal calls `linkStart` and sets no cookie, and lands on the link landing (the kept `?next` when not `/`, else `paths.linked`) with `?error=social_cross_site`; a new optional `crossSiteCode` renames the code. `start` is unchanged. Fixes #585.
