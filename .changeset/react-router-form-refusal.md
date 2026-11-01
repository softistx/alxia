---
'@alxia/react-router': minor
---

`apiErrors.formRefusal(error, language, fieldOf)` answers a fetcher form's refusal as `{ error, fieldErrors, status }`, each field issue under the form field `fieldOf` names, `error` empty when every issue found its field. `useFormRefusal(result)`, from `@alxia/react-router/fetcher`, returns the `FormErrors` of a fetcher result that carries field errors.
