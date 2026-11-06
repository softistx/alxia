---
'@alxia/react-router': minor
---

`socialRoutes().link` refuses a request whose `Sec-Fetch-Site` is any value but `same-origin` and `none` (`cross-site`, `same-site`…), so a page on another site cannot start a provider link for a signed-in visitor through the `SameSite=Lax` session cookie. The refusal does not call `linkStart`, sets no cookie, and lands on the link landing (the kept `?next`, else `paths.linked`, `/` by default) with `?error=social_cross_site`; a new optional `crossSiteCode` renames the code. With no header (Safari before 16.4, old browsers) the guard cannot tell, so the link goes on and only the `SameSite=Lax` cookie protects it. `start` is unchanged. Fixes #585.
