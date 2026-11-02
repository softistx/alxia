---
'@alxia/env': minor
---

Add the `fileOnly` option to `defineEnv`: a variable listed there is accepted only from `<NAME>_FILE`. The plain variable set is an `EnvError` issue naming it, and a required variable with no `<NAME>_FILE` is reported under the `_FILE` name ([#531](https://github.com/softistx/alxia/issues/531)).
