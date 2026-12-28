---
'@softistx/alxia-react-router': patch
---

`requireOidcUser` (`/oidc`): the sign-in redirect's `next` names the page. On a client navigation it named React Router's data request (`/reports.data?tab=all&_routes=…`), where the visitor then landed after signing in. It is now built with `nextOf`, as the `/session` sign-in redirect is, so a path starting with `//` comes back as a path of this site (`//host/x` as `/host/x`) instead of `/`.
