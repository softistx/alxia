---
'@softistx/alxia-react-router': patch
---

`help check` (and `loadHelpFlows`) now refuse front matter a strict YAML parser rejects: a quoted scalar holding a bare quote (`alt: "A card with an "or" divider"`) fails with the file and line, instead of passing and breaking later on GitHub or in `Bun.YAML.parse`. A doc that loaded before now fails at startup or build, naming the file and line. Double-quoted values decode the YAML 1.2 escapes (`\n`, `\t`, `\\`, `\"`, `\xXX`, `\uXXXX`, `\UXXXXXXXX`, …); a lone surrogate or a trailing backslash is refused.
