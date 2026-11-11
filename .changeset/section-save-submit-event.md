---
'@alxia/react-router': patch
---

`useSectionSave` and `useRowSave` return an `onSubmit` that takes a form event (`event?: BaseSyntheticEvent`, as React Hook Form's own `handleSubmit` does), instead of `event?: never`, so it fits `<form onSubmit>` and a `FormEventHandler` prop without a cast. `SectionForm.handleSubmit` is typed the same way.
