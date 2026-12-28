# @softistx/alxia-operators

## 0.3.0

### Minor Changes

- [#1223](https://github.com/softistx/alxia/pull/1223) [`a26f7a4`](https://github.com/softistx/alxia/commit/a26f7a447e440409b6bf63042f1406bd8b8ae8c9) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Store the operators on PostgreSQL: `@softistx/alxia-operators/sql` gives the same service and platform log over `@softistx/sql`, with the five tables to export from your schema. `@softistx/mongo`, `mongodb` and `@softistx/sql` are now optional peers: install those of the entry you import.

## 0.2.0

### Minor Changes

- [#1215](https://github.com/softistx/alxia/pull/1215) [`ceb4dbb`](https://github.com/softistx/alxia/commit/ceb4dbb62e76338328a09284d78c896b6a5053ae) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A `FORBIDDEN` `OperatorError` now says why in `reason` (`ForbiddenReason`):
  `not-operator`, `role` or `inactive` (an owner whose account can no longer sign
  in). `code`, `status` and `message` are unchanged, and no read is added. The
  reason is for the application's own mapping, such as 404 for `not-operator` and
  403 otherwise: do not send it to the client.

## 0.1.0

### Minor Changes

- [#1212](https://github.com/softistx/alxia/pull/1212) [`b33833e`](https://github.com/softistx/alxia/commit/b33833e0dbfb1233a682a5964e49f045e8e5a020) Thanks [@SteveGT96](https://github.com/SteveGT96)! - First release. The operators of a multi-tenant application, above its tenants,
  on `@softistx/mongo`: the `owner`, `admin` and `viewer` roles, invitations
  accepted by a verified address, a last owner that cannot be removed, an
  append-only platform log, a tenant suspension guard and a command for the first
  operator.
