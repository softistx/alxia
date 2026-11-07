---
'@alxia/graphql': minor
---

Add `batchLoader(request, name, load, options?)`: a small per-request batch loader. The keys asked for in one tick are de-duplicated and loaded with one call to `load`, each caller gets its own key's value (`undefined`, or the `fallback`, for a missing key), a key mapped to an `Error` rejects that caller alone, and the loader is scoped to the request object.
