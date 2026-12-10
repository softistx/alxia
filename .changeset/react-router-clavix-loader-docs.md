---
'@softistx/alxia-react-router': patch
---

Document the Clavix route files with `export const loader = clavix.routes.start.loader;`: React Router's route-exports plugin rejects the destructured `export const { loader } = ...` form.
