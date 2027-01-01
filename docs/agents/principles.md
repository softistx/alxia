# Principles

## Principles

- **No package has a dependency.** What one needs at runtime is a peer:
  `@softistx/alxia`, `zod`, `@softistx/graxia`. Bun's and the web platform's own APIs —
  `Bun.CookieMap`, `Bun.file`, Web Crypto, `CompressionStream`, `node:zlib`
  — are not dependencies. `verify:artifacts` fails a manifest with a
  `dependencies` field that lists anything.
- **The core knows no validator.** It reads `~standard`, and nothing in
  `@softistx/alxia` or `@softistx/alxia-openapi` names Zod. What only Zod can do goes in
  `@softistx/alxia-zod`. Specs may use Zod, a devDependency, and `core` has a spec
  with a schema written by hand to keep it honest.
- **A store is a contract, with two answers.** What keeps state —
  `@softistx/alxia-rate-limit`, `@softistx/alxia-cache` — defines its store's interface and
  ships a memory store; `@softistx/alxia-redis` answers the same interface across
  processes. The plugin never knows which it was given.
- **Modular by plugin, not by option.** A feature that can live outside the
  core does, as a package: a middleware given to `use` when it acts on
  requests, a plugin when it adds routes or `decorate`s. A plugin is either
  an app given to `plugin` — it adds context, routes or typed replies — or
  a function `Plugin`, given to `plugin` too, that returns the app
  unchanged in type; `plugin` takes exactly one, and throws when a function
  returns anything but an app. `use` takes middlewares alone, and throws
  when given an app. Plugins use the core's public API only: if one needs
  more, export it from the core.
- **The types are the product.** A mistake a type can catch is a compile
  error: a params schema that does not read the path, an unknown key in a
  route, an undeclared status, a body its schema refuses. Each has a
  `@ts-expect-error` in a spec; a new check gets one too, and a probe that
  the assertion really fails when wrong.
- **The spec is the contract.** alxia is OpenAPI spec first: the document
  is the source, written, never generated from the app. The routes are
  bound to the operations generated from it (`@softistx/openapi-codegen`'s
  `alxia` option, in the `api` template), `@softistx/alxia-openapi`'s `matchesSpec`
  checks that every operation has its route (a route the document lacks,
  proxied or hand-written, is reported as `extra`, and fails only under
  `strict: true`), and a client is generated from the same
  document by the developer's own generator. The server's types
  check a handler — what its middlewares add, its `reply` against its
  `responds`, its path — and accumulate no route table for a client:
  `Alxia<Ctx, Prefix>`, and a route returns the app unchanged in type. A
  handler cannot return a raw `Response`. A middleware's `Response` is
  outside the contract: use it only for what no operation describes. An
  `all` route may end with such a middleware in place of a handler
  (`AllEnd`, `boundary.ts`'s `ended`); it serves no operation, and
  `matchesSpec` lists it as `ALL`. Every route method shares one set of
  forms, `RouteApp<Method, …>` (`route-method.ts`): a form that read the
  method would make each method cost an instantiation of them again.
- **Order is meaning.** A middleware given to `use`, a `derive` and a
  `decorate` apply to the routes declared after them, at runtime and in the types
  alike; a group's stay inside it — its routes, and the requests no route
  matches under its prefix — and so do a plugin's that has a prefix of its
  own (`Scope.enclose`, `absorb`), which then adds nothing to the context
  after it (`MountedIn`). A 405 or a 426, which name a path's methods,
  also run the chain in force of every route at that path, after the
  app's, in declaration order, each owner's on its own copy of the
  context, so one group's `derive` never passes another's guard
  (`guarded.ts`; `in-force.ts` tells a hook in force from a route's own):
  an unprefixed group's guard refuses them as it refuses its routes, and
  a 404 runs the app's chain alone. The app's `use()` middlewares also wrap
  the router: a request no route matches — a 404, a 405, a preflight —
  runs every one of them, wherever declared, in declaration order, then
  its answer, so a `use()` after a route runs on unmatched requests and
  never on that route. A route's middlewares run in the order given,
  `validate` and `responds` among them, and what one passes `next` is
  typed only after it. Errors are rejections through `next()`; what no
  middleware catches is answered at the route boundary, outermost — an
  `HttpError`'s status and body, a 500, in the serving app's `errors`
  format (`answers.ts`) —
  and `settle(ctx, next())` gives an observer that answer early without
  swallowing the error: once the observer returns, the error goes on to
  the middlewares around it (`settled.ts`), and the response it made is
  sent when none catches it. So an observer (logger, telemetry,
  secure-headers, cors, compress) goes first, and a try/catch middleware
  after the observers, so they see its reply; it catches the error
  wherever it stands. Keep the runtime and the types in step.
- **One route model.** A route, a socket's upgrade and `route(operation)`
  take the same `...middlewares`, each a plain `(ctx, next)` function, and
  `use(...middlewares)` gives them to every route declared after it,
  before the route's own. What a middleware passes `next` is inferred, and
  the middlewares after it read it typed; each is checked against the
  context in force where it stands (`Step` and `Missing`,
  `types/step.ts`), so a middleware that reads what that context does not
  give is one compile error on it, naming the key. `use(path, …)` is
  matched against the request's path: decided at declaration when the
  route's own pattern settles it (`reach` in `scope-path.ts`), checked per
  request with a pattern compiled once when it does not, so a
  `/users/:id` route requested as `/users/admin` runs
  `use('/users/admin', …)`. The request's path is read fail closed, as the
  router, the static files and React Router read it: segments decoded, an
  encoded `/` splitting one, empty ones collapsed, compared without case;
  a path without `%` nor `/.` is read in place, allocating nothing. A
  plugin's `use(path, …)` is rebased with its routes when it is mounted.
  `chain.ts` runs a route's chain and the unmatched chain alike. Every
  package middleware is given to `use`. `use` refuses an app, and a
  `validate` or `responds` (their mark, `Symbol.for`, shared by two copies
  of core), and a middleware given a path adds nothing, a compile error
  otherwise: a subtree's context is a group's. `derive` stays, the
  shorthand for a middleware that only adds. The forms 0.4 deprecated — the
  request hooks, a list of hooks and the two helpers that made them, a
  schema before the handler or in the options, `use(plugin)`,
  `plugin(middleware)` —
  were removed in 0.5, and each throws or fails to compile with a message
  naming what replaced it (`removed-forms.spec.ts`). Every package factory
  is marked with `markFactory` (`Symbol.for('alxia.factory')`, shared by two
  copies of core), so `use`, a route and `plugin` refuse it uncalled at
  declaration; a new factory is marked too, with an `uncalled.spec.ts`, and
  the middleware it makes is a named function, which the route table shows.
  `compose` (`compose-middlewares.ts`) is flattened into the chain at
  declaration (`membersOf`), so it costs nothing per request.
- **Dev helps cost nothing outside dev.** `alxia({ dev })` (`dev/mode.ts`,
  on only when `NODE_ENV` is `development`: it fails closed) gates the route table,
  the 404 and 405 `hint` and the dev error page (`src/dev/`); the serving
  app's `dev` is read through `servedOf(ctx)`, and production's 404 and 500
  paths read one boolean more, never build what dev adds. Check the chain
  bench with `NODE_ENV=production` against the base when touching them.
- **Register the base, not a key.** `Register` names the chain that builds
  the context (`context: typeof base`), never the app that mounts the
  routes, whose type would then read itself (TS7022), and never a context
  key, which would type routes declared before what adds it. What reads it
  requires it: `defineRoutes()` carries the registered context in its own
  as a requirement `plugin` checks (`RequiredIn`, `Mounted` in
  `plugin-method.ts`), and `contextStorage()` marks its plugin with it.
  `defineAppMiddleware(fn)` reads it too (`RegisteredContext`), and is
  refused where the context does not give it; `defineMiddleware(fn)` reads
  `BaseContext` alone (`Requires = Empty`, as an inline middleware), so a
  middleware the registered base is itself built with stays sound, and a
  package's middleware names what it reads (`<Requires>`), never the app's
  registration.
  `alxia()` stays on `BaseContext`. A spec that
  needs `Register` augmented runs `tsc` on a program of its own under
  `test/register/`, which the package's `tsconfig.json` excludes, and
  core's `test/declarations/registered.ts`, excluded too, is compiled by
  the declaration build alone.
- **What leaves the server is the schema's output.** A reply, an event, a
  socket message is validated and sent as its schema gives it back.
