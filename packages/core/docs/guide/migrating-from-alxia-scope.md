# Migrating from the `@alxia` scope

The alxia packages moved to the `@softistx` scope. The code and the API are unchanged; the package
names differ, and so do the versions: each new name starts at the next minor of the old one, so an old
range such as `^0.27.0` resolves to nothing under the new name.

| Old name                 | New name                          | First version |
| ------------------------ | --------------------------------- | ------------- |
| `@alxia/core`            | `@softistx/alxia`                 | 0.28.0        |
| `@alxia/access`          | `@softistx/alxia-access`          | 0.3.0         |
| `@alxia/cache`           | `@softistx/alxia-cache`           | 0.4.0         |
| `@alxia/clavix`          | `@softistx/alxia-clavix`          | 0.2.0         |
| `@alxia/compress`        | `@softistx/alxia-compress`        | 0.4.0         |
| `@alxia/context-storage` | `@softistx/alxia-context-storage` | 0.4.0         |
| `@alxia/cors`            | `@softistx/alxia-cors`            | 0.4.0         |
| `@alxia/create`          | `@softistx/alxia-create`          | 0.9.0         |
| `@alxia/di`              | `@softistx/alxia-di`              | 0.3.0         |
| `@alxia/env`             | `@softistx/alxia-env`             | 0.6.0         |
| `@alxia/events`          | `@softistx/alxia-events`          | 0.3.0         |
| `@alxia/graphql`         | `@softistx/alxia-graphql`         | 0.19.0        |
| `@alxia/i18n`            | `@softistx/alxia-i18n`            | 0.7.0         |
| `@alxia/janus`           | `@softistx/alxia-janus`           | 0.5.0         |
| `@alxia/jwt`             | `@softistx/alxia-jwt`             | 0.9.0         |
| `@alxia/language`        | `@softistx/alxia-language`        | 0.4.0         |
| `@alxia/logger`          | `@softistx/alxia-logger`          | 0.7.0         |
| `@alxia/media`           | `@softistx/alxia-media`           | 0.12.0        |
| `@alxia/modules`         | `@softistx/alxia-modules`         | 0.6.0         |
| `@alxia/openapi`         | `@softistx/alxia-openapi`         | 0.7.0         |
| `@alxia/proxy`           | `@softistx/alxia-proxy`           | 0.5.0         |
| `@alxia/rate-limit`      | `@softistx/alxia-rate-limit`      | 0.7.0         |
| `@alxia/react-router`    | `@softistx/alxia-react-router`    | 0.83.0        |
| `@alxia/records`         | `@softistx/alxia-records`         | 0.2.0         |
| `@alxia/redis`           | `@softistx/alxia-redis`           | 0.8.0         |
| `@alxia/secure-headers`  | `@softistx/alxia-secure-headers`  | 0.6.0         |
| `@alxia/telemetry`       | `@softistx/alxia-telemetry`       | 0.10.0        |
| `@alxia/tenancy`         | `@softistx/alxia-tenancy`         | 0.8.0         |
| `@alxia/zod`             | `@softistx/alxia-zod`             | 0.3.0         |

`@alxia/core` becomes `@softistx/alxia`, and every other package `@alxia/<name>` becomes
`@softistx/alxia-<name>`. Subpaths keep their name: `@alxia/core/testing` is now `@softistx/alxia/testing`,
and `@alxia/react-router/vite` is `@softistx/alxia-react-router/vite`. `bun create @alxia` is now
`bunx @softistx/alxia-create` (`npx @softistx/alxia-create` works too): `bun create` and `npm create` look for
`@softistx/create-alxia`, which is not the package's name.

`@alxia/openapi-routes` and `@alxia/client` were retired before the move and are not renamed.

## Steps

1. Rewrite the imports and any other mention of the old names (docs, workflows, config), hidden
   folders included. `perl -pi` is portable across macOS and GNU. `@alxia/core` comes first, so that it
   becomes `@softistx/alxia` and not `@softistx/alxia-core`:

   ```sh
   rg -l --hidden --glob '!.git' --glob '!node_modules' --glob '!bun.lock' --glob '!CHANGELOG.md' '@alxia/' . \
     | xargs perl -pi -e 's#\@alxia/core(?![\w-])#\@softistx/alxia#g; s#\@alxia/([a-z][a-z0-9-]*)#\@softistx/alxia-$1#g'
   ```

   This also renames the dependency keys in `package.json`, but keeps their old ranges. The command skips every
   `CHANGELOG.md` and the lockfile, whose history keeps the old names: the lock is rewritten by
   step 2. A project that names `@alxia/openapi-routes` or `@alxia/client` (retired) should drop them first.

   Without ripgrep, list the files with
   `grep -rl --exclude-dir=node_modules --exclude-dir=.git --exclude=bun.lock --exclude=CHANGELOG.md "@alxia/" .` and pipe
   them to the same `xargs perl` line.

2. Set the ranges to the new versions (the old ones match nothing). Use only the packages you have:

   ```sh
   bun add @softistx/alxia@^0.28.0 @softistx/alxia-access@^0.3.0 @softistx/alxia-cache@^0.4.0 \
     @softistx/alxia-clavix@^0.2.0 @softistx/alxia-compress@^0.4.0 \
     @softistx/alxia-context-storage@^0.4.0 @softistx/alxia-cors@^0.4.0 \
     @softistx/alxia-create@^0.9.0 @softistx/alxia-di@^0.3.0 @softistx/alxia-env@^0.6.0 \
     @softistx/alxia-events@^0.3.0 @softistx/alxia-graphql@^0.19.0 @softistx/alxia-i18n@^0.7.0 \
     @softistx/alxia-janus@^0.5.0 @softistx/alxia-jwt@^0.9.0 @softistx/alxia-language@^0.4.0 \
     @softistx/alxia-logger@^0.7.0 @softistx/alxia-media@^0.12.0 @softistx/alxia-modules@^0.6.0 \
     @softistx/alxia-openapi@^0.7.0 @softistx/alxia-proxy@^0.5.0 @softistx/alxia-rate-limit@^0.7.0 \
     @softistx/alxia-react-router@^0.83.0 @softistx/alxia-records@^0.2.0 \
     @softistx/alxia-redis@^0.8.0 @softistx/alxia-secure-headers@^0.6.0 \
     @softistx/alxia-telemetry@^0.10.0 @softistx/alxia-tenancy@^0.8.0 @softistx/alxia-zod@^0.3.0
   ```

   `bun add` rewrites the existing entry, in `dependencies` or `devDependencies` alike. Peers that name
   an alxia package (in a library of yours) get the same range by hand.

3. **An app on `@softistx/alxia-graphql` moves graxia in the same change.** The package now peers on
   `@softistx/graxia` `^0.15.0` and `@softistx/graxia-graphiql` `^0.3.0`, the renamed `@graxia/core` and
   `@graxia/graphiql`. Follow
   [graxia's guide](https://github.com/softistx/graxia/blob/develop/packages/core/docs/guide/migrating-from-graxia-scope.md)
   (the same kind of codemod) and install them together:

   ```sh
   bun add @softistx/alxia-graphql@^0.19.0 @softistx/graxia@^0.15.0 @softistx/graxia-graphiql@^0.3.0
   ```

4. Run your typecheck and tests. An error that names a package (a missing peer, for example) now prints
   the new name.

Or do it without the codemod: `bun remove @alxia/core …`, then `bun add @softistx/alxia@^0.28.0 …`, then
replace the imports.

## The old names are deprecated

`@alxia/*` receives no further releases. Once the new names are published, each old package is
deprecated on npm with the message `moved to <new name>`, so an install of the old name prints a
warning. Nothing is unpublished: existing installs keep working. The retired `@alxia/openapi-routes` is deprecated the same way, pointing at `@softistx/alxia-openapi`. The deprecation is made by the
publish workflow (`scripts/deprecate-moved.ts`), idempotently, and only after the replacement is on npm.
