---
"@softistx/alxia-create": minor
---

Add the `product` template: one repository holding a Clavix-protected GraphQL API (`apps/api`) and its React Router BFF (`apps/ui`), with a typed GraphQL client, nonce CSP, i18n en/fr, a dev-only mock identity (`AUTH_MOCK=1`, accepted only with `NODE_ENV=development` or `test`), one Dockerfile with `api` and `ui` targets and a `compose.yaml`. `--tenancy single` is the default; `multi` makes the tenant an organisation. Nested manifests resolve sibling `workspace:` ranges, and `@softistx/alxia-secure-headers` joins the packages the CLI pins.
