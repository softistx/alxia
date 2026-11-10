---
'@alxia/react-router': minor
---

Add `@alxia/react-router/help`: per-role flow docs (`docs/flows/<name>.<lang>.md`, a front-matter with `id`, `title`, `roles`, `routes` and per-step `captures`, one `##` section per step, four WebP captures per screenshot). `loadHelpFlows` parses and validates them at build time from `import.meta.glob`, with errors naming the file and line, and resolves the captures to URLs; `useHelpFlows` (and the pure `resolveHelp`) answers the flows of the current route matches and the user's roles, the role to preselect and the other roles, falling back to the role overviews, in the shape of the `HelpSheet` of `@softistx/material`. `@alxia/react-router/help/check` and `alxia-react-router help check` fail the green bar when a screen route is covered by no flow (with an ignore list), a flow cites an unknown route, or a capture is missing. Fixes [#664](https://github.com/softistx/alxia/issues/664).
