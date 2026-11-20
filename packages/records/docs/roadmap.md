# Roadmap

What `@softistx/alxia-records` gives an app, and what is coming. This page is a
direction, not a commitment.

## Now

- **Moving to the `@softistx` scope.** The package is now `@softistx/alxia-records` (it was `@alxia/records`). Same code and API; replace the dependency and the imports ([migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md)). The old name is deprecated.

## Next

- **The claim rule.** Writing a referrer and purging its target can both
  commit when each sees the other's absence; an optional claim on the target's
  document, checked by the referrer's write, closes it. It depends on
  database hooks, so it needs its own ports.

## Later

Nothing scheduled yet.

## Not planned

- **A database driver or an audit log.** They are ports: the package imports
  neither.
- **A runtime dependency.** Its only peer is `typescript`.

## Shipped

Nothing published yet.
