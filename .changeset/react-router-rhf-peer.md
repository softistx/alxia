---
'@alxia/react-router': patch
---

`react-hook-form` is now an optional peer of `@alxia/react-router`: `SectionForm` (from `/fetcher`) is the shape `useSectionSave` and `useRowSave` take, and a React Hook Form `useForm()` result fits it. An app that uses those hooks with React Hook Form already has it installed; any other app needs nothing new.
