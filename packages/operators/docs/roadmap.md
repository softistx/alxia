# Roadmap

What `@softistx/alxia-operators` gives an app, and what is coming. This page is
a direction, not a commitment: the version something shipped in is the only
number on it.

## Now

Nothing in progress.

## Next

Nothing scheduled yet.

## Later

Nothing scheduled yet.

## Not planned

- **Reading a tenant's content.** Being an operator gives no access to it.
- **Screens.** The application draws them.
- **Managing operators over MCP.** Who runs the platform is not an agent's to
  decide.
- **Changing or deleting log entries.**

## Shipped

- **0.4.0**: the log filters by several actors, actions or tenants at once, and
  `count` gives the total under the same filters.
- **0.3.0**, PostgreSQL: the same service over `@softistx/sql`, from
  `@softistx/alxia-operators/sql`.
- **0.1.0**: the `owner`, `admin` and `viewer` roles; invitations accepted by a
  verified address; a last owner that cannot be removed; the platform log; the
  tenant suspension guard; the first-operator command.
