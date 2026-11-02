---
'@alxia/env': minor
---

`defineEnv` reads a variable from `<NAME>_FILE` when it is listed in the new `fromFile` option (Docker and Compose secrets). The file must not be readable by group or others, its content is trimmed and must be one value with no whitespace inside, errors name the variable and never the value, and setting both `<NAME>` and `<NAME>_FILE` is an error.
