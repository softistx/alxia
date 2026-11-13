---
'@alxia/react-router': minor
---

`@alxia/react-router/lists` adds `connectionPage(wanted, pageSize, fetchPage, { maxFirst })`, a loader's numbered page (`?page=3`) over a GraphQL connection paged by cursor: it walks `fetchPage(first, after)` from the start along `endCursor`, never asking more than `maxFirst` rows (default `100`), answers `{ rows, total, page, pageCount, skip }` with the page's rows alone, and gives the last page when the one wanted is past it.
