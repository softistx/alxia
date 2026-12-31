# @softistx/alxia-operators

## 0.4.1

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.

## 0.4.0

### Minor Changes

- [#1226](https://github.com/softistx/alxia/pull/1226) [`671fbec`](https://github.com/softistx/alxia/commit/671fbec82dc881be74eaddadd3e79fa456e0ea3c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The platform log takes one value or a list for each of `actor`, `action` and
  `tenantId` (any value of a list matches, an empty list filters nothing, 100
  distinct values at most), and `count(filter)` gives how many entries match.
  `createPlatformLog` now returns a `CountingPlatformLog`. The methods of
  `PlatformLog` are unchanged, but the filter fields of `LogQuery` widened to
  `string | readonly string[] | null`: your own implementation of `PlatformLog`
  that reads `query.actor` (or `action`, `tenantId`) as a string adapts.
  
  `null` is no filter, as `undefined` is, and any other value that is no string,
  in a list or not, throws a `TypeError`. 0.3.0 did not treat `null` this way: its
  types refused it, and passed anyway it matched entries with a `null` field on
  MongoDB and nothing on PostgreSQL.
  
  No schema, index or migration change, and cursors made before stay valid.
  
  The log keeps holding identifiers and a role only, with no free-text note; the
  guide says where to keep one.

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
