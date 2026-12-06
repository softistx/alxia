---
'@softistx/alxia-react-router': patch
---

`useFetcherAnswer` and `useFetcherPromise` no longer leave a promise pending when the caller re-renders in a way React bails out of (a `setState` to the value it already holds in the same tick as the submit). The answer effect runs every render and compares against the last answer handled, instead of being keyed on the data.
