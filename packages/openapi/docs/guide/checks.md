# The checks

This page covers `implemented` and `matchesSpec`: what they take, where to call them, and how to check an app
that has routes with middlewares or routes the document does not declare.
For how routes are matched, including prefixes and path shapes, see [How routes are matched](matching.md).
Where the operations come from is [Spec first](spec-first.md).

```ts
import { alxia } from '@softistx/alxia';
import { implemented, matchesSpec } from '@softistx/alxia-openapi';
import { operations as api } from './generated/alxia';

// pets, search: your own store and query
export const app = alxia()
	.route(api.getPet, ({ params, reply }) => {
		const pet = pets.get(params.petId);
		return pet ? reply.ok(pet) : reply.notFound({ title: 'No such pet' });
	})
	.route(api.searchEmployees, ({ body, reply }) => reply.ok(search(body)));

matchesSpec(app, api); // throws if an operation of the spec has no route; reports the routes the spec lacks as `extra`
matchesSpec(app, api, { strict: true }); // and throws on each route that is not in the spec
implemented(app, api); // throws only if an operation of the spec has no route
```

## The signatures

```ts
function implemented(
	app: { readonly routes: readonly RouteDefinition[] },
	operations: Operations,
	options?: ImplementedOptions,
): void;

function matchesSpec(
	app: { readonly routes: readonly RouteDefinition[] },
	operations: Operations,
	options?: MatchesSpecOptions,
): MatchesSpecReport;

type Operations =
	| { readonly [name: string]: RouteOperation }
	| readonly RouteOperation[];

interface ImplementedOptions {
	readonly prefix?: RoutePath; // `/${string}`, from @softistx/alxia
}

interface MatchesSpecOptions extends ImplementedOptions {
	readonly strict?: boolean; // fail on a route no operation declares
	readonly exclude?: (route: RouteDefinition) => boolean; // under strict
}

interface MatchesSpecReport {
	readonly extra: readonly { readonly method: string; readonly path: string }[];
}
```

Any `alxia()` app fits `app`: both read `app.routes`, every HTTP route the
app holds, groups and plugins included, with their full paths. They send
no request and start no server.

`RouteOperation` is `@softistx/alxia`'s, the type `app.route(operation,
...middlewares, handler)` reads: `{ method, path, schema? }`. So `operations` is what the
routes were declared from:

- the `operations` object of a generated `alxia.ts`, keyed by operation id
  ([Spec first](spec-first.md#2-generate-the-operations)). A message names
  each operation by its key;
- a list of operations, written by hand or picked from that object. A
  message names each one by its `schema.detail.operationId`, which the
  generator always writes, or by method and path alone when it has none.
  Declare a hand-written list `as const`, or type it `RouteOperation[]`, so
  each `method` stays a `Method`.

A path is written the router's way, `/pets/:petId`, as the generator writes
it, not OpenAPI's `/pets/{petId}`: an operation written with braces matches
no route.

Both return nothing when the check passes, and throw a `TypeError` when it
does not, listing everything that is wrong at once. An operation path no
route may be declared at — `/pets/:pet-id`, `/a/*/b` — is the exception: it
throws at once, with the core's reason for that path, since no route
could serve it ([troubleshooting](../troubleshooting.md#typeerror-implemented---is-not-a-parameter-name)).

## `implemented`

```text
TypeError: implemented(): 2 operations have no route: GET /pets/:petId (getPet), QUERY /employees (searchEmployees)
```

It lists each operation the app does not serve, in the order of
`operations`. Routes the document does not declare are fine: a health
check, a page, an admin route.

## `matchesSpec`

Called `exactly` until 0.2.0 of `@alxia/openapi-routes`; `exactly` and
`ExactlyOptions` were removed in 0.5.

```text
TypeError: matchesSpec(): 1 operation has no route: GET /pets/:petId (getPet)
```

It throws on each operation with no route, as `implemented` does. A route
of another method or path does not serve an operation, so a `PUT` route
where the spec says `GET` fails too. A route the document does not
declare does not fail: an app may proxy routes, serve a health check, the
docs or a hand-written route the spec never describes. They come back as
the report's `extra`, in the order the app declared them, so a test can
assert on them:

```ts
const { extra } = matchesSpec(app, api);
expect(extra).toEqual([{ method: 'POST', path: '/admin/reset' }]);
```

### `strict: true`

For a spec that must be exhaustive, `strict: true` fails on each route that
no operation declares too, after a `;`, in the order the app declared them:

```text
TypeError: matchesSpec(): 1 operation has no route: GET /pets/:petId (getPet); 1 route has no operation: POST /admin/reset
```

Either half appears only when it lists something. Before the check was
lenient, this was the only behaviour: upgrading, pass `strict: true` to
keep the old check.

`exclude` leaves a route out of the second half, and out of `extra`. It is given the
route as `app.routes` holds it — method, full path, schema — and returns
`true` for a route the document does not have to declare:

```ts
import { isReactRouterRoute } from '@softistx/alxia-react-router';

matchesSpec(app, api, {
	strict: true,
	// the pages a React Router app serves beside the API, and a metrics route of its own
	exclude: (route) => isReactRouterRoute(route) || route.path === '/metrics',
});
```

`isReactRouterRoute`, from `@softistx/alxia-react-router`, is one such predicate:
`true` for the routes `reactRouter()` declared, its catch-all and the
client build's files. Any function of the route works. The routes of
`apiDocs()` and the probes of `@softistx/alxia`'s `health()` — `/health` and
`/ready`, wherever mounted — need none: `matchesSpec` leaves them out
already, under `strict`, and from `extra`.

`exclude` is not consulted for the first half: an operation with no route
is always listed.

## Routes with middlewares

`app.route(operation, ...middlewares, handler)`, in `@softistx/alxia`, gives a
route declared from an operation the middlewares of any route. The
operation's schema is two of them, just before the handler: a `validate` of
its request, then a `responds` of its responses, which checks the handler's
reply alone. An `auth` placed before them answers 401 before the body is
read. `validate(operation)`, given the same operation, validates where it
stands instead, once. Put it after the auth: an anonymous client then gets
no body parsed, and no validation issues back, which would reveal the
schema:

```ts
import { alxia, defineMiddleware, validate } from '@softistx/alxia';
import { matchesSpec } from '@softistx/alxia-openapi';
import { operations as api } from './generated/alxia';

const auth = defineMiddleware(({ request, reply }, next) =>
	request.headers.has('authorization') ? next() : reply(401, { error: 'unauthorized' as const }),
);

export const app = alxia()
	.route(api.renamePet, auth, ({ params, body, reply }) => reply.ok(rename(params.petId, body.name)))
	.route(api.adoptPet, auth, validate(api.adoptPet), ({ params, reply }) => reply.created(adopt(params.petId)));

matchesSpec(app, api); // the routes are matched as any others: by method and path
```

The checks read `app.routes`, so middlewares change nothing for them. A
reply a middleware sends, such as `auth`'s 401, is sent as it is, even when
the document declares its status: the implicit `responds` checks the
handler's. To check the middlewares' replies too, place
`responds(operation)` before them; the route then adds no other:

```ts
import { responds } from '@softistx/alxia';

app.route(api.adoptPet, responds(api.adoptPet), auth, ({ params, reply }) => reply.created(adopt(params.petId)));
```

`responds(operation)` reads the operation's `schema.response`, and throws
`responds(): the operation GET /health declares no response` for one that
declares none.

## Where to call it

**In a test**, the usual place: the suite fails, naming every missing route,
before a client meets a 404.

```ts
// app.spec.ts
import { test } from 'bun:test';
import { implemented } from '@softistx/alxia-openapi';
import { app } from './app';
import { operations } from './generated/alxia';

test('every operation of the spec is served', () => {
	implemented(app, operations);
});
```

**At startup**, with the package installed as a dependency rather than a
dev dependency, once every route is declared and before `listen`, to refuse
to start a server that does not serve its spec. It runs once, over the
routes, and costs nothing per request:

```ts
implemented(app, operations);
app.listen(3000);
```

Call it after the last `route`, `use`, `plugin` and `group`: a route declared later is
not in `app.routes` yet.

## What it cannot see

- **An operation the generator left out.** `@softistx/openapi-codegen` skips an
  operation alxia cannot route or validate yet — a `TRACE`, a binary body,
  JSON Lines, server-sent events with text data — with an `ignored` warning,
  and it is not in `operations`. Read the generator's warnings: the check only
  knows the operations it is given
  ([what the generator leaves out](spec-first.md#what-the-generator-leaves-out-0110)).
- **A route that answers 404 on purpose.** A route is served if it is
  declared; what its handler does is the specs' to check.
