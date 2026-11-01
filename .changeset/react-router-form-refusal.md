---
'@alxia/react-router': minor
---

`@alxia/react-router/errors` adds `formRefusal(errors, error, language, fieldOf)` (also `apiErrors.formRefusal(error, language, fieldOf)`): a fetcher form's refusal as `{ error, fieldErrors, status }`, each field issue under the form field `fieldOf` names, `error` empty when every issue found its field. `useFormRefusal(result)` returns the `FormErrors` of a fetcher result that carries field errors.
