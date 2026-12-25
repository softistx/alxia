---
'@softistx/alxia-react-router': patch
---

`apiCallFailure` says where a refusal without a code comes from: its log line
also names the first error's path (list positions as `[]`), and the message
when it is GraphQL's own schema wording, such as `Cannot return null for
non-nullable field Person.scale.`. No other message is logged, since it can
quote user input. A refusal with a code keeps its line, and what is returned
does not change. `ApiErrorEntryLike` gains the optional `path`.
