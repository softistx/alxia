# Troubleshooting

Each entry is headed by the text you see: what `create-alxia` printed, what
Bun or the shell printed before it ran, what a new project's own commands
print, or — for a trap that prints nothing — the symptom.

**Before it runs**

- [`error: GET https://registry.npmjs.org/@softistx%2falxia-create - 404`](#error-get-httpsregistrynpmjsorgsoftistx2falxia-create---404)
- [`env: bun: No such file or directory`](#env-bun-no-such-file-or-directory)

**The command line**

- [`create-alxia: unknown template vue: use minimal, api, graphql, react-router or product.`](#create-alxia-unknown-template-vue-use-minimal-api-graphql-react-router-or-product)
- [`create-alxia: --template needs a template: minimal, api, graphql, react-router or product.`](#create-alxia---template-needs-a-template-minimal-api-graphql-react-router-or-product)
- [`create-alxia: unknown option --yes.`](#create-alxia-unknown-option---yes)
- [`create-alxia: one directory only, given a and b.`](#create-alxia-one-directory-only-given-a-and-b)
- [`create-alxia: no directory given, and no terminal to ask in.`](#create-alxia-no-directory-given-and-no-terminal-to-ask-in)
- [`create-alxia: no --template given, and no terminal to ask in.`](#create-alxia-no---template-given-and-no-terminal-to-ask-in)
- [`create-alxia: cancelled, nothing written.`](#create-alxia-cancelled-nothing-written)

**The directory**

- [`create-alxia: my-app is not empty (…), and create-alxia writes only into an empty directory.`](#create-alxia-my-app-is-not-empty--and-create-alxia-writes-only-into-an-empty-directory)
- [`create-alxia: my-app exists and is not a directory.`](#create-alxia-my-app-exists-and-is-not-a-directory)

**Writing the project**

- [`create-alxia: failed: …`](#create-alxia-failed-)
- [`create-alxia: warning: the registry did not answer for …; kept the versions the template ships.`](#create-alxia-warning-the-registry-did-not-answer-for--kept-the-versions-the-template-ships)
- [`typescript: kept to ^6.0.3 || ^7.0.0, where the newest is 7.0.2; npm's latest, 8.0.0, is outside it`](#typescript-kept-to-603--700-where-the-newest-is-702-npms-latest-800-is-outside-it)
- [`zod: no release within ^4.2.0; kept ^4.2.0`](#zod-no-release-within-420-kept-420)
- [`@softistx/alxia: the registry has no release within ^0.3.1 yet; wrote ^0.3.0, the newest of ~0.3.0`](#softistxalxia-the-registry-has-no-release-within-031-yet-wrote-030-the-newest-of-030)
- [`create-alxia: bun install failed; the files are written.`](#create-alxia-bun-install-failed-the-files-are-written)

**After**

- [`error: lockfile had changes, but lockfile is frozen`](#error-lockfile-had-changes-but-lockfile-is-frozen)
- [`error: Module not found "dist/server.js"`](#error-module-not-found-distserverjs)
- [`error: Cannot find package '…' from '/app/dist/server.js'`](#error-cannot-find-package--from-appdistserverjs)
- [`error: … is linked against glibc (DT_NEEDED libm.so.6), but this Bun build uses musl.`](#error--is-linked-against-glibc-dt_needed-libmso6-but-this-bun-build-uses-musl)
- [The project's `@softistx/alxia*` are older than npm's latest](#the-projects-softistxalxia-are-older-than-npms-latest)

**The `api` project's spec**

- [`openapi.yaml → src/generated: out of date, run nxgt-openapi generate`](#openapiyaml--srcgenerated-out-of-date-run-nxgt-openapi-generate)
- [`src/generated/` changes after moving `@softistx/openapi-codegen`](#srcgenerated-changes-after-moving-softistxopenapi-codegen)
- [`TypeError: matchesSpec(): 1 operation has no route: DELETE /todos/:id (deleteTodo)`](#typeerror-matchesspec-1-operation-has-no-route-delete-todosid-deletetodo)
- [`ResponseValidationError: POST /todos: the 201 reply does not match its schema`](#responsevalidationerror-post-todos-the-201-reply-does-not-match-its-schema)
- [`ValidationError: createTodo (POST /todos): Too small: expected string to have >=1 characters`](#validationerror-createtodo-post-todos-too-small-expected-string-to-have-1-characters)
- [`UndeclaredStatusError: getTodo (GET /todos/{id}): no 418 reply is declared`](#undeclaredstatuserror-gettodo-get-todosid-no-418-reply-is-declared)

**The `graphql` project's schema**

- [`The following stale files were detected: src/generated/resolvers.ts`](#the-following-stale-files-were-detected-srcgeneratedresolversts)
- [`src/generated/` changes after moving `@graphql-codegen/*`](#srcgenerated-changes-after-moving-graphql-codegen)
- [`error: Could not resolve: "../schema.graphql"`, or `TS2307` for it](#error-could-not-resolve-schemagraphql-or-ts2307-for-it)
- [`Sign in to add a note`](#sign-in-to-add-a-note)

**The environment**

- [`EnvError: The environment is invalid:`](#enverror-the-environment-is-invalid)
- [`403 {"error":"untrusted_proxy"}` behind a load balancer](#403-erroruntrusted_proxy-behind-a-load-balancer)

**Biome**

- [`bun ci` installs, and checks nothing](#bun-ci-installs-and-checks-nothing)
- [`× Found a nested root configuration, but there's already a root configuration.`](#-found-a-nested-root-configuration-but-theres-already-a-root-configuration)
- [`× Biome couldn't find an ignore file in the following folder: …`](#-biome-couldnt-find-an-ignore-file-in-the-following-folder-)

## Before it runs

### `error: GET https://registry.npmjs.org/@softistx%2falxia-create - 404`

**When:** `bunx @softistx/alxia-create` (or `npx @softistx/alxia-create`) is run against a
registry that has no `@softistx/alxia-create`: a mirror or a company registry that
does not proxy npm's. The URL is that registry's, not npmjs.org's.

**Why:** `bunx @softistx/alxia-create` installs `@softistx/alxia-create` from the registry Bun
is configured with, then runs its bin.

**Fix:** let the registry proxy npmjs.org, or point Bun at it for this one
command:

```sh
BUN_CONFIG_REGISTRY=https://registry.npmjs.org bunx @softistx/alxia-create my-app
```

### `env: bun: No such file or directory`

**When:** `npx @softistx/alxia-create` on a machine without Bun. On Linux it reads
`/usr/bin/env: 'bun': No such file or directory`.

**Why:** the bin starts with `#!/usr/bin/env bun`: it runs on Bun, and the
projects it writes do too.

**Fix:** install Bun 1.4.2 or later (`curl -fsSL https://bun.sh/install | bash`),
then run `bunx @softistx/alxia-create`.

## The command line

### `create-alxia: unknown template vue: use minimal, api, graphql, react-router or product.`

**When:** `--template` names a template the command does not have, or the
prompt was answered with one.

**Fix:** `--template minimal`, `--template api`, `--template graphql`,
`--template react-router` or `--template product`. `bunx @softistx/alxia-create --help` lists them.

### `create-alxia: --template needs a template: minimal, api, graphql, react-router or product.`

**When:** `--template` is the last argument, or `--template=` is empty.
The message names the option as typed: `-t needs a template` for `-t`,
`--template= needs a template` for the empty form.

**Fix:** name one: `bunx @softistx/alxia-create my-app --template minimal`.

### `create-alxia: --auth clavix is for the graphql and react-router templates only, not api.`

**When:** `--auth clavix` is given with a template other than `graphql` or
`react-router`.

**Fix:** use `--template graphql --auth clavix` or `--template react-router --auth clavix`,
or drop `--auth`. An unknown
value (`create-alxia: unknown auth saml: use none or clavix.`) is fixed the same
way.

### `create-alxia: --auth is not offered for the product template: Clavix is built in.`

**When:** `--auth` is given with `--template product`.

**Fix:** drop `--auth`. The `product` template always signs in with Clavix.

### `create-alxia: --tenancy is for the product template only`

**When:** `--tenancy` is given with a template other than `product`.

**Fix:** drop `--tenancy`, or use `--template product`. `single` is the
default; `multi` makes the tenant an organisation.

### `ORGANISATION_NOT_FOUND` / `No such organisation` (a `--tenancy multi` project)

**When:** an operation names an `organisationId` the viewer is not a member of.

**Why:** the API refuses a non-member and a missing organisation the same way,
so an id cannot be probed. In the UI the same case is a 404.

**Fix:** use an id from `organisations`. Test data needs the viewer to have
created the organisation or been added to its `memberships`.

### `create-alxia: unknown option --yes.`

**When:** an option the command does not take. It takes `--template` (`-t`),
`--auth`, `--tenancy`, `--no-install` and `--help` (`-h`); it never asks a
question the command line answered, so it needs no `--yes`.

**Fix:** drop it. With npm, options go after `--`, or npm reads them as
its own: `npx @softistx/alxia-create my-app -- --template api`.

### `create-alxia: one directory only, given a and b.`

**When:** two arguments that are not options: often a template given
without `--template`, as in `bunx @softistx/alxia-create my-app api`.

**Fix:** `bunx @softistx/alxia-create my-app --template api`.

### `create-alxia: no directory given, and no terminal to ask in.`

**When:** no directory on the command line, and standard input is not a
terminal: a script, CI, a pipe.

**Why:** the command asks only where it can; it does not guess a directory.

**Fix:** give it: `bunx @softistx/alxia-create my-app --template api`.

### `create-alxia: no --template given, and no terminal to ask in.`

**When:** a directory but no `--template`, with no terminal.

**Fix:** add `--template minimal`, `--template api`, `--template graphql` or
`--template react-router`.

### `create-alxia: cancelled, nothing written.`

**When:** a question was answered with the end of the input — Ctrl-D, or
a pipe that closed — before the project was written.

**Fix:** run the command again and answer, or give both on the command
line: `bunx @softistx/alxia-create my-app --template api`. An empty answer takes the
default in brackets.

## The directory

### `create-alxia: my-app is not empty (…), and create-alxia writes only into an empty directory.`

**When:** the directory exists and holds anything, a `.git` or a
`.DS_Store` included. The message names its first three entries.

**Why:** the templates write a `package.json`, a `README.md`, a
`.gitignore`: overwriting a project's own is never what was meant. Nothing
was written.

**Fix:** another directory, or empty this one. To keep a `.git`, create the
project beside it and move the files in.

### `create-alxia: my-app exists and is not a directory.`

**When:** a file has the name given.

**Fix:** another name.

## Writing the project

### `create-alxia: failed: …`

**When:** any other error while writing the project, with the error's own
message after `failed:` — most often the file system: `EACCES` writing
into a directory the user cannot write to, `ENOSPC` with the disk full.

**Fix:** what the message names, then run the command again: what was
written is removed — the target directory is emptied when it was there,
removed when it was not. A parent directory the command created for it, as
`a/b` for `a/b/my-site`, stays.

### `create-alxia: failed: the api template names @softistx/alxia-zod at workspace:, which this @softistx/alxia-create has no version for`

**When:** at once, before anything is written; the template and package
vary.

**Why:** a template names an `@softistx/alxia*` package at `workspace:^`, which
the command replaces with the version it was published beside, and this
release has none for that package. It is a broken `@softistx/alxia-create`
release, not your setup.

**Fix:** run the previous release, `bunx @softistx/alxia-create@<version>`, and
report it on [GitHub](https://github.com/softistx/alxia/issues).

### `create-alxia: warning: the registry did not answer for …; kept the versions the template ships.`

**When:** a dependency's metadata did not arrive within five seconds, or
the registry answered with an error. The project is still written, with the
template's own version for each package named.

**Why:** the versions are resolved when the project is written
([Versions](guide.md#versions)); without an answer the command keeps what
the template declares rather than fail. For the `react-router` template
that is React Router's, whose TypeScript may be older than alxia accepts.

**Fix:** once the registry answers, run the command again in an empty
directory, or move the packages named within alxia's ranges by hand:
`bun add -d typescript@^7 vite@^8`. The message can name an `@softistx/alxia*`
package too, on a mirror that does not hold alxia's: the range kept is the
one this `@softistx/alxia-create` was published with, which that mirror cannot
install either, so let it proxy npmjs.org. Behind a proxy, check `BUN_CONFIG_REGISTRY` or
`npm_config_registry`, which the command reads.

### `typescript: kept to ^6.0.3 || ^7.0.0, where the newest is 7.0.2; npm's latest, 8.0.0, is outside it`

**When:** a notice, not an error: a dependency has a newer major on npm
than the range alxia's packages accept. Vite, React Router and Zod print
the same line when it happens to them.

**Why:** a major alxia does not accept yet is untested with it: the
project gets the newest version inside the range.

**Fix:** nothing to do. The range widens in a release of alxia's packages
once the major is tested, and the next `@softistx/alxia-create` takes it.

### `zod: no release within ^4.2.0; kept ^4.2.0`

**When:** a notice: the registry answered for the package, but none of its
releases is in the range alxia's packages accept — a registry mirror that
holds only some versions, most often. The template's own version is kept.
An `@softistx/alxia*` package prints it too when the registry holds none of the
range's minor, not even an older patch.

**Fix:** check what the registry holds (`bun pm view zod versions`), let
the mirror fetch the missing ones, or write a version within the range by
hand after the project is created.

### `@softistx/alxia: the registry has no release within ^0.3.1 yet; wrote ^0.3.0, the newest of ~0.3.0`

**When:** a notice, not an error, right after an alxia release: the
registry lists `@softistx/alxia-create`'s new version but not yet the
`@softistx/alxia` (or `@softistx/alxia-react-router`) published beside
it. npm can take a few minutes to serve a version everywhere.

**Why:** a project written with `^0.3.1` would fail its `bun install` with
`No version matching "^0.3.1" found`. The command writes the newest release
of the same minor instead; `^0.3.0` still takes 0.3.1.

**Fix:** nothing to do. Once the registry serves the new version,
`bun update @softistx/alxia` moves the project to it.

### `create-alxia: bun install failed; the files are written.`

**When:** `bun install` exited non-zero in the new project; its output,
just above, says why. The command exits 1, and lists `bun install` among
the next steps.

**Fix:** what its output says, then `cd my-app && bun install`. The
project is complete; only `node_modules` is missing.

## After

### `error: GET https://registry.npmjs.org/@softistx%2f... - 404`

**When:** `docker build` in a project stops at `RUN ... bun install --frozen-lockfile`
with a 404 for an `@softistx/*` package.

**Why:** the package is private on npmjs, and the build had no read token.

**Fix:** pass the token as the BuildKit secret the `Dockerfile` reads. It is
written for the install alone and removed in the same step, so no layer holds it:

```sh
docker build --secret id=npm_token,env=NPM_TOKEN -t my-app .
```

### `error: lockfile had changes, but lockfile is frozen`

**When:** `docker build` in a project stops at
`RUN bun install --frozen-lockfile`.

**Why:** the project's `Dockerfile` installs exactly what `bun.lock`
records, and `package.json` now asks for something it does not: a
dependency added or changed by hand, without `bun install`, or a `bun.lock` left
behind in a clone where `package.json` moved on without it.

**Fix:** run `bun install`, commit `bun.lock`, and build again. The other
traps of the `react-router` image, a write refused to the `bun` user among them, are in
[`@softistx/alxia-react-router`'s troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/troubleshooting.md#eacces-permission-denied-open-app).

### `error: Module not found "dist/server.js"`

**When:** `bun start` in an `api` project that was never built, or whose
`dist/` was deleted.

**Why:** `start` runs the build, `NODE_ENV=production bun dist/server.js`, as the image does;
it no longer runs `src/server.ts`. `bun dev` runs the sources.

**Fix:** build first:

```sh
bun run build && bun start
```

### `error: Cannot find package '…' from '/app/dist/server.js'`

The container stops at startup; in the `react-router` image the path is
`/app/build/server/index.js`. For a package loaded with `require`, Bun
writes `Cannot find module '…'`. Or the server starts and a request fails
with `ENOENT: no such file or directory`.

**When:** the image holds the build alone, `dist/` or `build/`, as the
`Dockerfile` copies it, and a dependency is not inside the bundle: one
the build was told to leave external, or one that cannot be bundled, a
native addon (a `.node` file) or a package that reads files of its own
folder at runtime.

The image runs `bun --no-install`, Bun's flag, not create-alxia's
option of the same name: without the flag, Bun finds no
`node_modules` and fetches the missing package from npm at startup, at
whatever version npm has, instead of failing.

**Why:** the image has no `node_modules`. `bun run build` bundles every
dependency into one file, and only what it leaves out must be installed
beside it.

**Fix:** mark the package external, and give the image the production
dependencies. In `api`, in the `build` script:

```json
"build": "bun build src/server.ts --target=bun --outdir=dist --minify --sourcemap=linked --external sharp"
```

In `react-router`, in `vite.config.ts`:

```ts
export default defineConfig({
	ssr: { external: ['sharp'] },
	plugins: [tailwindcss(), reactRouter(), alxia()],
});
```

Then in the `Dockerfile`, a stage for the production dependencies, copied
beside the build:

```dockerfile
# Before the build stage.
FROM oven/bun:1.5.0 AS production-dependencies
WORKDIR /app
COPY package.json bun.lock* bunfig.toml* ./
RUN bun install --frozen-lockfile --production

# In the final stage, before USER bun.
COPY --from=production-dependencies /app/node_modules ./node_modules
```

`grep '^import' dist/server.js` (or `build/server/index.js`) lists what
the bundle still imports: Node's and Bun's modules, and the packages left
external.

### `error: … is linked against glibc (DT_NEEDED libm.so.6), but this Bun build uses musl.`

The container stops at startup, or at the first request that loads the
package, with the path of a `.node` file in `node_modules` and
`code: "ERR_DLOPEN_FAILED"`. The library named after `DT_NEEDED` is
whichever one the addon links first: `libc.so.6`, `libstdc++.so.6` or
another; the fix is the same.

**When:** a package is kept external and installed beside the build, as
the previous entry says, and it loads a native addon built for glibc
alone.

**Why:** the final stage is `oven/bun:1.5.0-alpine`, whose C library is
musl. The bundle is JavaScript, which runs the same there, but a `.node`
file is compiled against one C library, and one compiled for glibc
cannot load on musl, even with `gcompat`. A package that publishes a
musl build too, as `sharp` does, works: `bun install`, `--production` too,
puts both variants in `node_modules`, and the package picks musl's.

**Fix:** run the final stage on Debian's image, `oven/bun:1.5.0`, which
holds glibc. The build stages stay as they are:

```dockerfile
# The final stage.
FROM oven/bun:1.5.0
```

The image is about 200 MB larger.

### The project's `@softistx/alxia*` are older than npm's latest

**Symptom:** a fresh project declares `@softistx/alxia` at `^0.3.4` while npm
has `0.4.0`, and the output said `@softistx/alxia: kept to ^0.3.1, where the
newest is 0.3.4; npm's latest, 0.4.0, is outside it`.

**Why:** alxia's packages move only within the ranges the `@softistx/alxia-create`
that ran was published with ([Versions](guide.md#versions)): a new minor
is outside them, and a release of `@softistx/alxia` alone does not release a
new `@softistx/alxia-create`.

**Fix:** `bunx @softistx/alxia-create@latest` for the newest `@softistx/alxia-create`, and in
an existing project
`bun add @softistx/alxia@latest && bun add --dev @softistx/alxia-openapi@latest` (`api`) or
`bun add @softistx/alxia@latest @softistx/alxia-react-router@latest` (`react-router`), reading
[`@softistx/alxia`'s upgrading page](https://github.com/softistx/alxia/blob/develop/packages/core/docs/upgrading.md)
for what a minor changed.

### A page test no longer finds its exact tag

`expect(received).toContain(expected)`, with `Expected to contain:
"<h1>Title</h1>"` and the page's HTML holding `<h1 vt-update="none">Title</h1>`.

**When:** a `react-router` project's test reads a page's HTML from the
server and matches the first element of a route's page by its exact tag.

**Why:** the root's `<Outlet />` is inside React's `<ViewTransition>`
([Page transitions](guide.md#page-transitions)), and React's server render
marks the element it wraps with a `vt-*` attribute, such as
`vt-update="none"`.

**Fix:** match the tag whatever its attributes, or query the page by role
and accessible name:

```ts
expect(html).toMatch(/<h1[^>]*>Title<\/h1>/);
```

## The `api` project's spec

### `openapi.yaml → src/generated: out of date, run nxgt-openapi generate`

`bun run verify` stops at its first step, with the stale files listed
below the line:

```
openapi.yaml → src/generated: out of date, run nxgt-openapi generate
  src/generated/types.ts
  src/generated/operations.ts
  src/generated/paths.ts
  src/generated/alxia.ts
```

**When:** `bun run generate --check`, alone or as `verify`'s first step,
after `openapi.yaml` changed and `bun run generate` was not run, or after
a file of `src/generated/` was edited by hand. It writes nothing and exits 1.

**Why:** `src/generated/` is committed, so that nothing is generated at
install or build ([the `api` template](guide.md#srcgenerated)); the check
is what keeps it equal to `openapi.yaml`.

**Fix:** generate, then commit the files with the spec:

```sh
bun run generate
git add openapi.yaml src/generated
```

A change made by hand in `src/generated/` is lost: make it in
`openapi.yaml`.

### `src/generated/` changes after moving `@softistx/openapi-codegen`

**Symptom:** `bun run verify` fails with
`openapi.yaml → src/generated: out of date, run nxgt-openapi generate`
right after `bun add --dev --exact @softistx/openapi-codegen@…`, with no
change to `openapi.yaml`.

**When:** the generator moved to another minor, `0.13.x` to `0.14.0`. A new
project never hits it: the command keeps the template's version
([Versions](guide.md#versions)).

**Why:** the generated files are the output of one release of the
generator, and another minor may write them differently: an option's
default, a new file, another form for a schema. That is why the template
pins it exactly.

**Fix:** generate again, then read what changed before committing it:

```sh
bun run generate
git diff src/generated
bun run verify
```

The diff is what the new release writes differently; `bun run verify`
tells whether the app still compiles and passes against it. To stay
where you were, pin the previous version again, `0.13.0` after a move to `0.14.0`:
`bun add --dev --exact @softistx/openapi-codegen@0.13.0`.

### `TypeError: matchesSpec(): 1 operation has no route: DELETE /todos/:id (deleteTodo)`

With several, `2 operations have no route: …`; under `matchesSpec(app, operations, { strict: true })`, a route outside
the spec reads `1 route has no operation: …`, after a `;` when both happen.

**When:** `bun test`, in `src/app.spec.ts`, after an operation was added
to `openapi.yaml` and `bun run generate` run, before `src/routes/todos.ts` routes
it. The path is in alxia's form, `/todos/:id`, and the `operationId` is
in parentheses.

**Why:** `matchesSpec(app, operations)` checks that every operation
of `src/generated/alxia.ts` has a route of its method and path (and, under
`strict`, that every route has an operation).

**Fix:** bind the operation in `src/routes/todos.ts`
([Adding an operation](guide.md#adding-an-operation)):

```ts
  .route(operations.deleteTodo, requireKey, ({ params, todos, reply }) => {
    const index = todos.findIndex(({ id }) => id === params.id);
    if (index === -1) return reply.notFound({ error: "not_found" as const });
    todos.splice(index, 1);
    return reply.noContent();
  });
```

For a route deliberately outside the spec, a health check say, see
[`@softistx/alxia-openapi`'s troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/openapi/docs/troubleshooting.md#typeerror-matchesspec--routes-have-no-operation-).

### `ResponseValidationError: POST /todos: the 201 reply does not match its schema`

The client gets `500 {"error":"internal"}`, and the server prints the
error, with the field that broke the schema after the colon:

```text
ResponseValidationError: POST /todos: the 201 reply does not match its schema: title: Invalid input: expected string, received undefined
```

The method, path and status are the route's and the reply's.

**When:** the handler's reply does not match what `openapi.yaml` declares
for its status. A middleware's own reply, such as `requireKey`'s 401, is
not checked, unless `responds(operation)` stands before it. The types refuse most of
these, so it comes from data the types do not see (a database row,
`JSON.parse`, `any`, a cast), or from `openapi.yaml` changed and
generated while the code still sends the old shape.

**Why:** a route bound with `route(operation, …)` checks the handler's
reply against the operation's responses, so a client generated from the same
spec never reads a body it was not told about. A body the spec refuses is
not sent.

**Fix:** send what the spec declares, or change the spec, generate, and
send that:

```ts
reply.created({ id: todo.id, title: todo.title, done: todo.done }) // Todo: { id, title, done }
```

The other forms of the error, and how to turn the check off, are in
[`@softistx/alxia`'s troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/core/docs/troubleshooting.md#responsevalidationerror--the-200-reply-does-not-match-its-schema).

### `ValidationError: createTodo (POST /todos): Too small: expected string to have >=1 characters`

A test of the app's own 400 or 401 throws in the test, before any request
reaches the app:

```text
ValidationError: createTodo (POST /todos): Too small: expected string to have >=1 characters
```

The operation, method and path are the call's, and the text after the colon is
the first issue's message (several are joined with `; `). The same class
also throws for a reply the spec does not describe (a body that is not valid
JSON, a value its schema refuses), whose `failure.kind` is `'response'`;
`'request'` is the one here.

**When:** the test sends what `openapi.yaml` refuses (an empty `title`, a
missing key) to see the app answer 400 or 401.

**Why:** the client checks every request against the spec before it sends
it, by default, and throws what the server would refuse. Nothing was sent.

**Fix:** build a second client that does not check requests, and use it for
the tests of a refusal. Keep the first one for the calls that must pass:

```ts
const api = createOpenApiClient(http, operations);
const raw = createOpenApiClient(http, operations, {
  validate: { request: false },
});

const reply = await raw.op("createTodo", { json: { title: "" } });
expect(reply.status).toBe(400);
```

A request the types forbid (`/todos/first`) goes through `app.request()`.
See [Testing with the generated client](https://github.com/softistx/alxia/blob/develop/packages/openapi/docs/guide/testing.md#keep-one-apprequest-test).

### `UndeclaredStatusError: getTodo (GET /todos/{id}): no 418 reply is declared`

A test through the client throws, naming the status the app answered:

```text
UndeclaredStatusError: getTodo (GET /todos/{id}): no 418 reply is declared
```

The error's `status` is the status and its `response` the unread `Response`,
so a test can read the body to see what the app sent.

**When:** the app answers a status `openapi.yaml` does not declare for that
operation: a 500 from a handler that threw, a 404 or 403 the spec never
mentioned, a status a middleware sent.

**Why:** the client reads a reply by the statuses the operation declares, so
a client generated from the spec never returns a body it was not told about.

**Fix:** if the status is right, declare it under the operation's
`responses` in `openapi.yaml`, then `bun run generate`; if the app should not
send it, fix the route (a 500 is usually the handler's bug, so read
`error.response`). A test of a status the spec leaves out on purpose goes through
`app.request()`, which reads whatever comes back.

## The `graphql` project's schema

### `The following stale files were detected: src/generated/resolvers.ts`

`bun run verify` stops at its first step, with the stale file listed
below the line:

```
The following stale files were detected:
  - src/generated/resolvers.ts
```

**When:** `bun run generate --check`, alone or as `verify`'s first step,
after `schema.graphql` or `codegen.ts` changed and `bun run generate` was
not run, or after `src/generated/resolvers.ts` was edited by hand. It
writes nothing and exits 1.

**Why:** `src/generated/` is committed, so that nothing is generated at
install or build; the check is what keeps it equal to `schema.graphql`.

**Fix:** generate, then commit the file with the schema:

```sh
bun run generate
git add schema.graphql src/generated
```

A change made by hand in `src/generated/` is lost: make it in
`schema.graphql`, or in `codegen.ts`.

### `src/generated/` changes after moving `@graphql-codegen/*`

**Symptom:** `bun run verify` fails with
`The following stale files were detected` right after
`bun add --dev --exact @graphql-codegen/cli@…`, or one of the two
plugins, with no change to `schema.graphql`.

**When:** a generator moved to another version. A new project never hits
it: the command keeps the template's versions, `@graphql-codegen/cli` 7.4.3,
`typescript` 6.1.0 and `typescript-resolvers` 6.1.0
([Versions](guide.md#versions)).

**Why:** `src/generated/resolvers.ts` is the output of one release of the
generator and its plugins, and another may write it differently. That is
why the template pins the three exactly.

**Fix:** generate again, read what changed before committing it, and verify:

```sh
bun run generate
git diff src/generated
bun run verify
```

To stay where you were, pin the previous versions again:
`bun add --dev --exact @graphql-codegen/cli@7.4.3`.

### `error: Could not resolve: "../schema.graphql"`, or `TS2307` for it

**When:** `bun run build` prints `error: Could not resolve: "../schema.graphql"`, or `bun run typecheck` prints `error TS2307: Cannot find module '../schema.graphql' or its corresponding type declarations`: neither can resolve the import
of `schema.graphql` that `src/schema.ts` makes, or the file is not where
`../schema.graphql` says: the project's root.

**Why:** the import is `import typeDefs from "../schema.graphql" with { type: "text" }`:
Bun reads the file as text, and `bun run build` bundles it into
`dist/server.js`. TypeScript knows the module through `src/graphql.d.ts`,
which declares `*.graphql`, and the text attribute is what makes Bun read
it as a string and not as a module.

**Fix:** keep `schema.graphql` at the root, `src/graphql.d.ts` in
`src/` (the `tsconfig.json` includes `src`), and the import as written,
attribute included:

```ts
import typeDefs from "../schema.graphql" with { type: "text" };
```

### `Sign in to add a note`

**When:** a new project's `addNote` mutation answers an error with the
message `Sign in to add a note` and the code `UNAUTHENTICATED`. It is the
template working, not failing.

**Why:** `viewerOf` reads `Authorization: Bearer <token>` and gives each
resolver a `viewer`, `null` without a known token; `addNote` throws a
`GraphQLError` when it is `null`. The development token is `ada-token`.

**Fix:** send it:

```sh
curl localhost:3000/graphql -H 'content-type: application/json' \
  -H 'authorization: Bearer ada-token' \
  -d '{"query":"mutation { addNote(text: \"Hello\") { id } }"}'
```

Tokens live in `src/store.ts`: replace them with a session lookup or a
JWT check outside development.

### `EnvError` naming `CLAVIX_ISSUER`, or a 401 on every request (`--auth clavix`)

**When:** a project written with `--auth clavix` fails to start naming
`CLAVIX_ISSUER`, `CLAVIX_AUDIENCE` or `CLAVIX_API_ORIGIN`, or answers 401
`dpop_proof_replay` or `invalid_dpop_proof` to a client.

**Why:** the three variables are required and read once at start; in
production the issuer and the origin must be https. A 401 means the proof's
`htu` is not `CLAVIX_API_ORIGIN` plus the path, or its `jti` was seen already
(the memory store is per process: behind several replicas set `REDIS_URL`).

**Fix:** copy `.env.example`, set the three values to the tenant's issuer, the
API's audience and its public origin.

### `Missing environment variables: API_PUBLIC_URL` and a sign-in that loops (`--auth clavix`, react-router)

**When:** a `react-router` project written with `--auth clavix` stops at start
naming `API_PUBLIC_URL`, `APP_ORIGIN` or `CLAVIX_SCOPE`, or `ready()` names
`CLAVIX_ISSUER`, `CLAVIX_CLIENT_ID` or a secret file; or "Sign in" returns to
`/sign-in` again and again.

**Why:** the app reads its environment once and refuses to run without it, so a
half-configured sign-in never starts. Bun loads `.env` from the project folder
(`bunfig.toml`); a secret is a file path (`CLAVIX_SESSION_SECRET_FILE`), not a
value. A loop comes from a redirect URI Clavix does not know: register
`${APP_ORIGIN}/auth/clavix/callback` on the client, and `${APP_ORIGIN}/sign-in`
as its post-logout address.

**Fix:** copy `.env.example` to `.env`, set the five required values and the two
secret files, and register both addresses with Clavix.

## The `product` project

### `AUTH_MOCK=1 authenticates every request: it is a development seam and is refused unless NODE_ENV is development or test.`

**When:** an app of a `product` project starts with `AUTH_MOCK=1` and a
`NODE_ENV` that is not `development` or `test`: `production`, `staging`, or
unset.

**Why:** the mock identity signs everybody in; it is a development seam, and
both apps accept it only in development or test, so a forgotten `NODE_ENV` in a
container fails closed.

**Fix:** remove `AUTH_MOCK` from the environment of the container, and give it
the Clavix settings from `.env.example`. For local work, start the apps with
`bun dev` (it sets `NODE_ENV=development`).

### `AUTH_MOCK=1: every request is trusted as the user its x-mock-user header names.`

**When:** an app of a `product` project logs this warning at start.

**Why:** the mock identity is on. It is only a development seam: the check
refuses it outside `NODE_ENV=development` and `test`, but `NODE_ENV` alone is not a
proof of the environment, so each app also warns loudly, once, whenever the mock is on.

**Fix:** none in development. If you see it anywhere else, remove `AUTH_MOCK`
from the environment and restart.

### `/terms` and `/privacy` show a PLACEHOLDER notice

**When:** a `product` project's legal pages show a warning saying the text is a placeholder.

**Why:** the template ships neutral text so the links work; it is not legal advice.

**Fix:** replace the `legal.terms` and `legal.privacy` bodies in `apps/ui/app/i18n/resources.ts`, in both languages, and drop the warning.

### Icons are blank boxes in a `product` project

**When:** every icon draws as an empty box.

**Why:** material's `Icon` points at sprite sheets on the app's own origin and ships none (Font Awesome is licensed to the app). The template copies the Free sheets into `apps/ui/public/assets/icons/sprites/` before `dev` and `build`; the folder is missing when that script did not run (a build that skips the `prebuild` script).

**Fix:** run `bun run icons` in `apps/ui`, or call `bun run build` / `bun run dev` instead of `react-router build` directly.

### The account avatar shows initials instead of the picture

**When:** the header's account menu shows the initials of a signed-in user who has a Clavix picture.

**Why:** the picture is the BFF's `/media/accounts/:id/picture` route (the CSP allows `img-src 'self'` only). It is built only when the account id matches `[A-Za-z0-9_-]{1,64}`, and the route needs the `accountPictureRelay` of `@softistx/alxia-react-router` mounted at `/media`. With `AUTH_MOCK=1` there is no picture by design.

**Fix:** keep the `media` route of `app/routes.ts`, and check that the issuer answers the relay for that account.

### The language picker snaps back after a reload

**When:** choosing a language in Settings, then reloading, shows the previous one.

**Why:** the choice is saved in the `lang` cookie, which `languageOf` reads before `Accept-Language`. The cookie is set by the server (`POST /language`, a same-origin JSON action); a browser that blocks cookies, or an `I18nProvider` without `onLanguageChange`, loses it.

**Fix:** keep the `language` route in `app/routes.ts` and `onLanguageChange` posting to it in `app/root.tsx`.

### `/sign-in` redirects to Clavix instead of showing a page

**When:** opening `/sign-in` in a `product` project goes straight to `/auth/clavix`.

**Why:** Clavix is the only method, so the page shows only for a signed-out notice (`?signed-out=1`), a refusal (`?clavix-error=…&ref=…`) or an expired session (`?expired=1`). With `AUTH_MOCK=1` it goes to `/home`.

**Fix:** none; it is by design.

### The feedback widget does not appear in a `product` project

**When:** `FEEDBACK_WIDGET_SRC` and `FEEDBACK_WIDGET_KEY` are set and no widget shows.

**Why:** the widget needs both variables (the server warns at start when only one is set), loads in the signed-in shell only, and the script must be an https URL (http only on localhost outside production; the server refuses to start otherwise, naming `FEEDBACK_WIDGET_SRC`). An empty value, as `docker compose` passes for an unset `${X:-}`, counts as unset.

**Fix:** set both, restart the UI, sign in, and check the console for a Content-Security-Policy violation: only the script's origin is allowed, in `script-src` and `connect-src`.

### `mail is off: set BUMAIL_KEY_FILE or MAIL_URL`

**When:** the API warns at start, or a send fails with the transport code `MAIL_DISABLED`.

**Why:** neither `BUMAIL_KEY_FILE` nor `MAIL_URL` is set, and `NODE_ENV` is not `development` (which prints mails to the console).

**Fix:** set `BUMAIL_KEY_FILE`, `BUMAIL_URL` and `MAIL_FROM`, or `MAIL_URL` and `MAIL_FROM`.

### `BUMAIL_KEY_FILE must not be readable by group or others`

**When:** the API refuses to start with a bumail key file.

**Why:** the file holds a service key and its mode lets another user read it.

**Fix:** `chmod 600` the file, owned by the user the API runs as (uid 1000 in the image). The key is never printed; a file that does not hold a `bumail_…` key is refused the same way.

### The installed app shows the placeholder icon

**When:** the installed app or its home screen icon is the default mark.

**Why:** `public/pwa-*.png` and `maskable-icon-512x512.png` are placeholders that ship with the template.

**Fix:** replace the four files with your mark, keeping their names (`@vite-pwa/assets-generator`, `minimal-2023` preset).

### `schema.graphql` differs between `apps/api` and `apps/ui`

**When:** `bun run schema:check` prints a diff.

**Why:** the UI generates its typed documents from its own copy of the API's
schema, so the two must match.

**Fix:** `bun run --cwd apps/ui schema:sync` copies the API's file and
generates again; commit both.

## The environment

### `EnvError: The environment is invalid:`

`bun dev`, `bun start` or `bun test` stops before it listens, in the `api`
and `graphql` projects, with every variable that failed:

```
EnvError: The environment is invalid:
  PORT: Invalid input: expected number, received NaN; expected number
  API_KEY: Invalid input: expected string, received undefined; expected string
```

**Why:** `src/env.ts` calls `defineEnv` from `@softistx/alxia-env`, which checks each
variable with its own Zod schema once, when the module is first imported,
from `Bun.env` (the shell's, and the `.env` Bun loads). A value that fails
stops the process, as the first request that read it would have failed
later. A secret's value is never printed: `API_KEY` shows as `***`.

**Fix:** set the variables the message names, in the shell or in `.env`
(`cp .env.example .env`), or remove the wrong line:

```sh
PORT=3000 bun dev
```

A malformed `TRUSTED_PROXIES` stops the app the same way, through
`@softistx/alxia`'s `parseTrustedProxies`, naming the entry. It is
comma-separated CIDR ranges or addresses (`10.0.0.0/8,172.16.0.0/12`) or the
keyword `cloudflare` (any case); unset or blank it declares no proxy:

- `TRUSTED_PROXIES: parseTrustedProxies: "not-a-range" is not an IP address, a CIDR range or the keyword cloudflare`
- `TRUSTED_PROXIES: parseTrustedProxies: entry 2 is empty`, for `a,,b` or a trailing comma (the entries count from 1)
- `TRUSTED_PROXIES: parseTrustedProxies: "10.0.0.1:8080" has a port: name the proxy's address or range alone`
- `TRUSTED_PROXIES: parseTrustedProxies: "10.0.0.0 /8" contains a space`
- `TRUSTED_PROXIES: parseTrustedProxies: "0.0.0.0/0" would trust every address`, also `::/0` and `::ffff:0:0/96`

A variable the schema gives a default (`PORT`, the `api` project's
`API_DOCS`) is fine unset. The `api` project's `API_KEY` defaults to
`dev-key` under `NODE_ENV=development` (`bun dev`) and `test` (`bun test`)
alone: `bun start`, the image and any other `NODE_ENV` require it, so set
it there (`docker run -e API_KEY=…`). `bun test` sets `NODE_ENV=test`: a
`.env` that sets `NODE_ENV` to another value overrides it.

### `403 {"error":"untrusted_proxy"}` behind a load balancer

**Symptom:** with `TRUSTED_PROXIES` set, a request is answered 403
`{"error":"untrusted_proxy"}`: in the `api` project, an
`application/problem+json` problem with status 403 and the `detail`
`Forwarding headers from a connection that is no trusted proxy`. The app's
logger writes no line for it.

**Why:** the request carries `X-Forwarded-For`, `X-Forwarded-Proto`,
`X-Forwarded-Host` or `Forwarded`, from a connection `TRUSTED_PROXIES` does
not name. That is either a client going around the proxy, claiming an
address, or the proxy itself, whose range is missing from the list: behind
Docker, Kubernetes or a cloud load balancer, the connection's address is the
proxy's *private* one, not the one the clients see. A request with no
forwarding header is never refused, so a health probe passes and the symptom
can look intermittent.

**Fix:** list the range the proxy connects from, which is the address the
app sees as its peer, not the public one:

```sh
TRUSTED_PROXIES=10.0.0.0/8,172.16.0.0/12 bun start
```

If the request should not come through a proxy at all (a local `curl` with
a copied `X-Forwarded-For`), drop the header. In a spec, `app.request` has
no connection: give `fetch` a server whose `requestIP` names a proxy, as
`src/proxy.spec.ts` does. See
[Behind a proxy](guide.md#behind-a-proxy) and `@softistx/alxia`'s
[`403 {"error":"untrusted_proxy"}`](https://github.com/softistx/alxia/blob/develop/packages/core/docs/troubleshooting.md#403-erroruntrusted_proxy).

## Biome

### `bun ci` installs, and checks nothing

**Symptom:** `bun ci` in a project prints an install, `bun install
v1.4.2`, and no Biome output; a CI step meant to lint passes whatever the
code.

**Why:** `bun ci` is Bun's own command, `bun install --frozen-lockfile`,
and a command Bun knows wins over a script. The projects name their
read-only check `check:ci` for that reason
([Lint and format](guide.md#lint-and-format)).

**Fix:** run the script by `bun run`:

```sh
bun run check:ci   # biome ci alone
bun run verify     # biome ci, typecheck, then test or build
```

### `× Found a nested root configuration, but there's already a root configuration.`

**When:** Biome runs from a folder above the project that has its own
`biome.json`: the project was created inside a monorepo, and `biome ci`
runs from the monorepo's root.

**Why:** the project's `biome.json` is a root configuration, so that it
works on its own. Biome takes one root per run; a configuration below it
must say it is nested.

**Fix:** to keep the monorepo's settings and add the project's, make the
project's nested, at the top of its `biome.json`:

```json
{
  "root": false,
  "extends": "//",
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json"
}
```

and keep the rest of the file. `"extends": "//"` takes the root's
settings, which the project's own override. To use the monorepo's
settings alone, delete the project's `biome.json` and its
`@biomejs/biome`.

### `× Biome couldn't find an ignore file in the following folder: …`

**When:** `bun run check:ci`, `check`, `lint` or `format` in a project
with no `.gitignore`, deleted or renamed, and outside any git repository.
Inside one, Biome reads git's ignore rules and runs.

**Why:** `biome.json` sets `vcs.useIgnoreFile`, which skips what
`.gitignore` names. Inside a git repository Biome falls back on git's
own ignore rules; with no `.gitignore` and no repository, it refuses to
run rather than skip nothing.

**Fix:** put a `.gitignore` back, even an empty one, or set
`"useIgnoreFile": false` in `biome.json`'s `vcs`: `files.includes` still
skips the build output.
