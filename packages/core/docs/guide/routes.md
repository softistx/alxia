# Routes and validation

This page covers declaring a route: its path, its options and middlewares,
what `validate` and `responds` check, how each part of the request is read,
and what the app answers when a request matches nothing or is refused.

```ts
import { alxia, responds, validate } from '@softistx/alxia';
import { z } from 'zod';

const app = alxia().get(
	'/users/:id/posts',
	validate({
		params: z.object({ id: z.coerce.number().int() }),
		query: z.object({ tag: z.string().optional() }),
	}),
	responds({ 200: z.array(z.object({ id: z.number(), title: z.string() })) }),
	({ params, query, reply }) => reply(200, findPosts(params.id, query.tag)),
);
```

## The route methods

```ts
app.get(path, handler);                              // nothing validated, any reply
app.get(path, ...middlewares, handler);              // up to 8, run in the order given
app.get(path, options, ...middlewares, handler);     // options: bodyLimit, detail
app.get(path, auth, validate(schemas), responds(responses), handler);
```

The last argument is the handler, which returns the route's reply. Before
it, the route's middlewares: plain `(ctx, next)` functions written inline,
shared ones typed by `defineMiddleware`, and those `validate` and `responds`
make. Each reads what the ones
before it passed `next`; they run after the `use` middlewares, `derive`s
and `decorate`s declared before the route, in the order given ([Middleware](middleware.md#a-routes-middlewares)). An object right
after the path is the route's options.

`get`, `post`, `put`, `patch`, `delete`, `options`, `head`, `query` and
`all` take the same arguments ([Every method: `all`](#every-method-all)). `ws` declares a socket ([WebSockets](websockets.md)); `static`,
`file` and `page` serve files ([Static files](static-files.md)).

```ts no-check
interface RouteMethod<M, Ctx, Prefix>
	extends MiddlewareForms<RouteApp<Method, Ctx, Prefix>>,
		OptionsForms<RouteApp<Method, Ctx, Prefix>> {}
// every method shares one set of forms: no form reads the method

// MiddlewareForms: one overload per count of middlewares, 0 to 8. With two:
<const Path extends RoutePath, R1 extends MiddlewareReturn, R2 extends MiddlewareReturn, Result extends …>(
	path: Path, // a literal the app would refuse does not compile: `Invalid path: …`
	m1: (ctx: /* the context in force, and the request as it arrived */, next: NextFunction) => R1,
	m2: (ctx: /* the same, and what m1 passed `next` */, next: NextFunction) => R2,
	handler: (ctx: /* the same, and what m2 passed `next`; `reply` typed by a `responds` */) => MaybePromise<Result>,
): Alxia</* … the app, unchanged in type: a route adds nothing to it */>;

// OptionsForms: the same, with the options after the path
<const Path extends RoutePath, const Options extends RouteOptions, R1 extends MiddlewareReturn, Result extends …>(
	path: Path,
	options: Options, // no schema: a key of one does not compile
	m1: (ctx: …, next: NextFunction) => R1,
	handler: (ctx: …) => MaybePromise<Result>,
): Alxia</* … the app, unchanged in type */>;
```

Each middleware is checked against the context in force where it stands: a
shared one that reads a key the route does not give there is one error, on
that middleware, naming the key
([What the types refuse](#what-the-types-refuse)).

A route method checks its arguments when the route is declared, and a
mistake throws a `TypeError` at startup:

| Declared | Thrown |
| --- | --- |
| no handler last | `GET /a: the handler is missing` |
| something other than a function among the middlewares | `GET /a: middleware 1 is not a function: a middleware is (ctx, next) => …, or a validate() or responds()` |
| the middlewares in a list, `[auth]`, past the types | `GET /a: a route takes its middlewares after the path, not in a list: drop the brackets` |
| a schema in the options, past the types — the form `(path, schema, handler)` of 0.3 included | `GET /a: the options hold no schema (body): give validate(…) and responds(…) among the middlewares`, naming every schema key it holds |

A handler must return a reply. One that returns anything else is answered
with a 500, and the server logs
`GET /path: the handler returned no reply. Return ctx.reply(status, body).`
What a middleware may return, and the errors of one that returns anything
else, are on [Middleware](middleware.md#a-routes-middlewares).

### `QUERY`

`query` declares a route for the HTTP `QUERY` method: a read, safe and
idempotent like a `GET`, whose criteria travel in the body — a search too
long or too structured for a query string. Its body is read and validated
like a `POST`'s, and a refused one is the same [400](#the-400).

```ts
const app = alxia().query(
	'/users/search',
	validate({ body: z.object({ name: z.string().min(1), roles: z.array(z.string()).default([]) }) }),
	responds({ 200: z.array(z.object({ id: z.number(), name: z.string() })) }),
	({ body, reply }) => reply.ok(searchUsers(body.name, body.roles)),
);
// QUERY /users/search, content-type: application/json, {"name":"A"} → 200
// QUERY /users/search, {"name":""}                                    → 400
```

It is in the `Allow` of a 405 on its path, like any route. The OpenAPI document declares it as the path's
`query` operation (OpenAPI 3.2), and `@softistx/alxia-cors` allows it by default. A cache does not:
`@softistx/alxia-cache` keys `GET` and `HEAD` only, as a `QUERY`'s key would have to
include its body.

### Every method: `all`

`all` declares one route for every method at its path: what a proxy, a
GraphQL-style endpoint or a handler that reads `request.method` itself is
declared with. It is a route like `get`'s — the same middlewares, typed
the same, `validate`, `responds`, the options, `defineRoutes` and
`Register` — listed in `app.routes` as `ALL`:

```ts
import { alxia, validate } from '@softistx/alxia';
import { z } from 'zod';

const app = alxia()
	.get('/hooks/:source', ({ params, reply }) => reply(200, deliveries(params.source)))
	.all('/hooks/:source', validate({ params: z.object({ source: z.enum(['github', 'stripe']) }) }), ({ params, request, reply }) =>
		reply(202, record(params.source, request.method)),
	);
// GET  /hooks/github → the get route
// POST /hooks/github → the all route, as PUT, DELETE, … would be
```

Its last argument may also be a middleware that answers in place of a
handler — `proxy(url)` from `@softistx/alxia-proxy` is one — with the options before
it, and nothing between them: the chain in force (`use`, `derive`, a
group's) runs first. Its `Response` is sent, as a middleware's is, and its
`next()` answers 404, since nothing is after it. Only `all` takes one: a
handler of any other route returns a reply.

```ts
import { alxia } from '@softistx/alxia';
import { proxy } from '@softistx/alxia-proxy';

const app = alxia()
	.use(auth)
	.all('/api/*', { bodyLimit: 1024 * 1024 }, proxy('http://users.internal:8080', { rewrite: '/api' }));
```

Which route answers a request at its path:

- **A route of the path's own method wins**, whatever the order declared:
  `get('/r')` answers `GET /r` beside `all('/r')`. The explicit route is
  the narrower declaration, as a literal segment wins over a parameter.
- **`HEAD`** goes to the path's `HEAD` route, else its `GET` (sent without
  the body), else the `all` route, also sent without a body: its handler
  sees `HEAD` and may answer it as a `GET`.
- **`OPTIONS`** reaches the `all` route like any method, a CORS preflight
  included. `@softistx/alxia-cors` given to `use` before it answers the preflight
  first.
- **No 405 at its path.** Every method has a route there, a custom one
  (`PROPFIND`) included, so the path never answers 405, and its 405
  hint and `Allow` never apply.
- **A socket's upgrade** is not one of its methods: it needs a `ws` route,
  which wins at the same path; without one, it is a `GET`.
- **The path is chosen before the method** ([Which route answers](#which-route-answers)):
  `all('/api/*')` beside `get('/api/health')` leaves `/api/health` its own
  path, so `POST /api/health` is a 405 that allows `GET`, not the `all`
  route. Give `/api/health` an `all` of its own, or leave it to the wildcard.

In a group or a plugin with a prefix, the path is under it, behind its
chain, as any route; a `fork()` copies it. In dev, the route table lists it
as `ALL`, and a 404's hint offers it whatever the request's method.
`@softistx/alxia-openapi`'s `matchesSpec` reads it as `ALL /api/*`: it serves no
operation of the document, and is reported in `extra`, a failure under
`strict`.

`all` or `use(path, …)`: a middleware given to `use('/api', …)` runs on
every request under `/api` that reaches a route declared after it, and on
those no route matches, so it shadows the routes after it there; it adds
nothing to `app.routes`. `all('/api/*', …)` is one route: the routes beside
it keep their methods, the route table and `matchesSpec` see it, and a 404
elsewhere never runs it.

### Routes as data: `route`

`route(operation, handler)` declares a route whose method, path and schema
are plain data — `{ method, path, schema? }` — instead of arguments: an
operation written once and shared between modules, or one a code generator
writes from an OpenAPI document.
`route(operation, ...middlewares, handler)` takes the middlewares of any
route, up to 8, and reads the operation's `schema` as two more, just
before the handler: a `validate` of its request parts, so a middleware
reads the request as it arrived and an `auth` answers 401 before the body
is read; then a `responds` of its `response`, which checks the handler's
reply — a middleware's reply, an auth's 401, is its own. Given
`validate(operation)` or `responds(operation)` among the middlewares, the
route runs it there instead, once
([Middlewares on a route declared as data](#middlewares-on-a-route-declared-as-data)).
A list, `route(operation, [auth], handler)`, throws
`GET /pets/:petId: a route takes its middlewares after the path, not in a list: drop the brackets`.

```ts
// operations.ts: data, importing only the schemas
import { z } from 'zod';

const Pet = z.object({ id: z.number(), name: z.string() });

export const getPet = {
	method: 'GET',
	path: '/pets/:petId',
	schema: {
		params: z.object({ petId: z.coerce.number().int() }),
		response: { 200: Pet, 404: z.object({ error: z.literal('not_found') }) },
	},
} as const;

export const health = { method: 'GET', path: '/health' } as const;
```

```ts
// app.ts
import { alxia } from '@softistx/alxia';
import { getPet, health } from './operations';

const app = alxia({ prefix: '/api' })
	.route(getPet, ({ params, reply }) => {
		const pet = findPet(params.petId); // params.petId: number
		return pet ? reply.ok(pet) : reply.notFound({ error: 'not_found' });
	})
	.route(health, ({ reply }) => reply(200, 'ok'));
// GET /api/pets/1 → 200, GET /api/pets/x → 400, GET /api/health → "ok"
```

It is exactly the route `app[method](path, options, ...middlewares, validate(…), responds(…), handler)`
declares from the same schemas, at its path under the prefix
(`'/api/pets/:petId'` above): the same context, and the same checks, at
compile time — a params schema that does not
read the path, an unknown schema key, a status the operation does not declare.
`method` is any `Method`, `QUERY` included; an operation without `schema` is
a route without one.

**Keep the literals.** An operation in a variable of its own needs `as const`
— or `satisfies RouteOperation` — so that its `method` and `path` stay
`'GET'` and `'/pets/:petId'` rather than `string`; without it, `route`
refuses the operation with
[`route() needs one method: declare the operation as const`](../troubleshooting.md#route-needs-one-method-declare-the-operation-as-const).
An operation written inline, `app.route({ method: 'GET', path: '/x' }, …)`,
needs neither. An operation typed `RouteOperation`, or whose method is a union,
is refused the same way: its route would be typed under every method while
being served under one.

```ts no-check
interface RouteOperation {
	readonly method: Method;
	readonly path: RoutePath;
	readonly schema?: RouteSchema;
}
/** The operation's `schema`, or `Empty`. */
type OperationSchema<Operation> = Operation extends { readonly schema: infer Schema extends RouteSchema }
	? Schema
	: Empty;

// app.route: OperationMethod, whose forms are OperationForms<App>, one per count of middlewares
<const Op extends RouteOperation, R1 extends MiddlewareReturn, Result>(
	operation: CheckedOperation<Prefix, Op>, // one method, a literal path, a schema that reads it
	m1: Middleware</* the route's context before the operation's validate */, R1>,
	handler: (ctx: /* … what m1 added, the validated parts, reply typed by the implicit responds */) => MaybePromise<Result>,
) => Alxia</* … the app, unchanged in type */>;
```

### Middlewares on a route declared as data

The operation's `validate` and `responds` stand just before the handler,
in that order, unless you place them: `validate(operation)` validates the
operation's request parts where it stands, and the route runs no other;
`responds(operation)` likewise. A `validate` counts as the
operation's when it checks each of those parts by the very schema the
operation names, so `validate(renamePet)` on a route declared from a copy,
`{ ...renamePet, path }`, counts too. A `validate` of other schemas is one
more middleware: the route still validates the operation's parts before the
handler, and the body, read once, is checked by both.

One thing the types of `route` say differently from the runtime, and it
is rare: a middleware placed after `validate(operation)` that passes
`next({ body })` (or `params`, `query`, `headers`, `cookies`) is typed, in
the handler, by the operation's schema, though the handler receives what
the middleware passed. Give such a value another name — `next({ draft })`
— and both are typed as they run. A part the operation has no schema for
is typed as the middleware passed it, as it runs.

```ts
import { alxia, defineMiddleware, validate } from '@softistx/alxia';
import { z } from 'zod';

const Pet = z.object({ id: z.number(), name: z.string() });
export const renamePet = {
	method: 'PATCH',
	path: '/pets/:petId',
	schema: {
		params: z.object({ petId: z.coerce.number().int() }),
		body: z.object({ name: z.string().min(1) }),
		response: { 200: Pet, 401: z.object({ error: z.literal('unauthorized') }) },
	},
} as const;

export const renameDraft = { ...renamePet, path: '/drafts/:petId' } as const;

const auth = defineMiddleware(({ request, reply }, next) => {
	const user = request.headers.get('x-user');
	return user === null ? reply(401, { error: 'unauthorized' as const }) : next({ user });
});

const app = alxia()
	// auth first: a stranger gets 401 before his body is read
	.route(renamePet, auth, ({ user, params, body, reply }) =>
		reply(200, { id: params.petId, name: `${body.name} (by ${user})` }),
	)
	// validate first: a bad body gets 400 before anyone is asked
	.route(renameDraft, validate(renameDraft), auth, ({ params, body, reply }) =>
		reply(200, { id: params.petId, name: body.name }),
	);
```

The operation's `responds` stands just before the handler, so it checks
the handler's reply alone: `auth`'s 401 is sent as it is, though the
operation declares a schema for it. To check the middlewares' replies by
the operation's responses too, place `responds(operation)` before them — a
reply a middleware after it makes with a declared status is then sent as
its schema's output, or refused with a 500, as before 0.4:

```ts
import { responds } from '@softistx/alxia';

app.route(renamePet, responds(renamePet), auth, ({ user, params, body, reply }) =>
	reply(200, { id: params.petId, name: `${body.name} (by ${user})` }),
); // auth's 401 checked by the operation's 401 schema
```

`responds(operation)` reads `schema.response`, and throws
[`responds(): the operation PATCH /pets/:petId declares no response`](../troubleshooting.md#responds-the-operation-get--declares-no-response)
where it is called when there is none. Before the operation's `validate`,
a middleware reads `params` as strings and `body` as `undefined`, as on
any route.

## Paths

| Segment | Matches | Read as |
| --- | --- | --- |
| `/users` | that segment | — |
| `/:id` | one segment | `params.id`, a string, URL-decoded |
| `/*` | the rest of the path, possibly empty; last segment only | `params['*']` |

```ts
app.get('/files/*', ({ params, reply }) => reply(200, params['*']));
// GET /files/a/b.txt → "a/b.txt"
```

Paths are checked when the route is declared, and a mistake throws a
`TypeError` at startup:

| Declared | Thrown |
| --- | --- |
| `'users'` | `The route path "users" must start with "/"` |
| `'/a/*/b'` | `"/a/*/b": "*" may only end a path` |
| `'/a/:id/:id'` | `"/a/:id/:id" declares ":id" twice` |
| `'/at/10:30'` | `"/at/10:30": ":" may only start a segment, as a parameter` |
| `'/*.js'` | `"/*.js": "*" may only be a whole segment, as a wildcard` |
| `'/a/./b'` | `"/a/./b": "." is a dot segment, which a request's URL never keeps` |
| `'/café'` | `"/café" is not encoded as a request's URL carries it: declare "/caf%C3%A9"` |
| `'/users/:userId'` after `'/users/:id'` | `"/users/:userId" has the shape of "/users/:id" with other parameter names. Use the same names: the two would match the same requests.` |
| the same method and path twice | `GET /a is declared twice: keep one; if two apps are built on one base, build each on base.fork()` |

A path written as a literal is refused by its type first: the call does
not compile, and the message is the `TypeError` above after
`Invalid path:`, so the mistake shows in the editor before the app runs:

```ts
app.get('/at/10:30', handler);
// error TS2345: Argument of type '"/at/10:30"' is not assignable to parameter of type
// '"Invalid path: \"/at/10:30\": \":\" may only start a segment, as a parameter"'.
```

The type reads a path's own syntax — the rows from `'/a/*/b'` to
`'/a/./b'`; `'users'` fails on `RoutePath` instead — under the app's
prefix and the group's. Left to the `TypeError` are a literal the URL
percent-encodes (`/café`), a path typed `string` or holding a
`` `${string}` ``, a plugin's routes under the prefix `plugin` gives them, and
what takes two routes: a shape or a method and path declared twice
([troubleshooting](../troubleshooting.md#argument-of-type--is-not-assignable-to-parameter-of-type-invalid-path-)).

The middle four keep a path one that `Bun.serve` accepts at `listen` and
reads as `fetch` does. Bun's router takes a `:` anywhere in a segment for
a parameter and a segment starting with `*` for a wildcard, throws on a
non-ASCII path, and compares a literal with the request's target as it was
sent, where `fetch` reads the URL's pathname. So a path is declared as a
request's URL carries it: percent-encoded where the URL encodes,
`/caf%C3%A9` for `/café`, and with no `.` or `..` segment, which the URL
resolves away. A client encodes what it asks for, so a request for `/café`
reaches `/caf%C3%A9`, through `fetch` and `listen` alike. What a URL leaves
as it is stays allowed: `%` and escapes, compared as written (`/caf%c3%a9`
is another path), `|`, `~`, `'`, `/.well-known`, an empty segment as in
`/a//b`.

A request whose target is not as its URL carries it, such as
`GET /files/../admin` sent unresolved by a raw client, is routed by its
URL, `/admin`, under `listen` as through `fetch`: a route with parameters
or a wildcard that Bun's router hands such a request to routes it again,
as `fetch` does. A [page](static-files.md) is the exception: `Bun.serve`
serves it itself, so it is matched on the target as sent.

### Which route answers

When several paths match a request, the one chosen is the one `Bun.serve`'s
router chooses under `listen`, and `app.fetch` and `app.request` choose it
the same way, so a test, a dev server going through `fetch` and production
route alike. The order of declaration plays no part:

- **Segment by segment, a literal beats a parameter, which beats a
  wildcard.** The first segment where two paths differ decides: `/users/me`
  over `/users/:id`, `/users/:id` over `/users/*`, `/api/*` over `/*`, and
  `/a/:id` over `/:x/b` for `/a/b`.
- **A path that leads nowhere gives way.** For `/a/b/d`, `/a/b/c` does not
  match, so `/:x/b/d` answers.
- **A trailing slash is a segment of its own.** `/a/*` matches `/a/` and
  `/a/x`, not `/a`; `/:id` does not match an empty segment. Only when no
  path matches that strictly is a trailing slash forgiven: `/users/`
  reaches `/users`, `/files` reaches `/files/*`.
- **The path is chosen before the method.** With `GET /users/:id` and
  `POST /users/me`, `GET /users/me` is a 405 that allows `POST`: `/users/me`
  is the path, and it has no `GET`.

```ts
app
	.get('/*', ({ reply }) => reply(200, 'page'))
	.get('/api/*', ({ reply }) => reply(200, 'api'));
// GET /api/users → "api", through fetch and listen alike
```

<a id="the-schema"></a>

## `validate` and `responds`

Two middlewares the core runs itself, placed among the route's others:

```ts
validate(schemas: { params?, query?, headers?, cookies?, body? }): Middleware; // each any Standard Schema
responds(responses: { [status: number]: StandardSchemaV1 }): Middleware;
validate(operation: RouteOperation): Middleware; // its schema's request parts
responds(operation: RouteOperation): Middleware; // its schema.response
```

Each is marked as the core's own — at runtime with
`Symbol.for('alxia.builtin')`, in its type with `BuiltinMark<'validate'>`
or `BuiltinMark<'responds'>` — so a route tells one apart from your
middlewares, even made by another copy of `@softistx/alxia`. A route with no
middleware and no schema runs no validation step at all.

`validate` reads each part it is given a schema for, and passes the
schema's **output** on, typed, to the middlewares after it and the handler:
a schema that coerces turns `"7"` into `7`, a default fills a missing key.

| Part | Validates | What is read without it, or before it |
| --- | --- | --- |
| `params` | the path parameters, which arrive as strings; a key the path lacks, optional or not, does not compile ([below](#what-the-types-refuse)) | `{ readonly id: string }`, from the path; `pathParams` holds them, after a `validate` too |
| `query` | the query string | `Readonly<Record<string, string \| readonly string[]>>` |
| `headers` | the request headers, names lowercased | `Readonly<Record<string, string>>` |
| `cookies` | the `Cookie` header, by name; a second `validate` of the cookies reads the request's again, not what the first gave back | `Readonly<Record<string, string>>`; the middlewares before the `validate` read these |
| `body` | the body, parsed by its `content-type` | `undefined`: read `ctx.request` yourself |

`responds` declares the body of each status the route may answer. The
handler's `reply` is then typed by it — a declared status only, with a body
its schema takes — and its reply is checked by that schema and sent as its
output: an unknown key the schema strips never leaves the server
([Replies](replies.md#with-response-schemas)). A middleware placed after it
that replies with a declared status is checked the same way; one with
another status, or placed before it, is sent as it is
([Where `validate` stands](middleware.md#where-validate-stands)).

```ts
import { alxia, responds, validate } from '@softistx/alxia';
import { z } from 'zod';

const app = alxia().get(
	'/search',
	{ detail: { summary: 'Search', tags: ['search'] } },
	validate({
		query: z.object({ q: z.string(), page: z.coerce.number().int().default(1) }),
		headers: z.object({ 'accept-language': z.string().optional() }),
		cookies: z.object({ session: z.string() }),
	}),
	responds({ 200: z.object({ q: z.string(), page: z.number(), language: z.string() }) }),
	({ query, headers, reply }) =>
		reply(200, { q: query.q, page: query.page, language: headers['accept-language'] ?? 'en' }),
);
```

At run time `validate`'s schemas check what a client sends, and
`responds`' what it may read — what the OpenAPI document a client is
generated from declares, its 400 included. The document declares them, not
the app: `app.routes[i].schema` holds the route's options alone. A route bound to a generated operation, `route(operation, …)`,
takes both from the document, into its chain (`app.routes[i].schema`
keeps its `detail`). Where
each stands changes which answer comes first, a 401 or a 400
([Middleware](middleware.md#where-validate-stands)).

### The options

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `bodyLimit` | `number` | the `bodyLimit()` in force, or none | the most bytes the body may hold, a 413 past it ([Body size](#body-size-bodylimit)) |
| `detail` | `RouteDetail` | none | nothing at runtime: `summary`, `description`, `operationId`, `tags`, `deprecated`, in `app.routes`. A generated operation carries the document's, and `@softistx/alxia-openapi`'s `matchesSpec` names an operation by its `operationId` when the operations are a list |

```ts
interface RouteOptions {
	readonly bodyLimit?: number;
	readonly detail?: RouteDetail;
}
```

The options hold no schema. `{ body: Post }` there beside a middleware does
not compile, and throws where the route is declared when the types are
passed by: give `validate({ body: Post })` among the middlewares.

### Query strings

A key given once is a string; given more than once, an array. So
`?tag=a&tag=b` reads `{ tag: ['a', 'b'] }` and `?tag=a` reads
`{ tag: 'a' }`. A list that may hold one item has to accept both:

```ts
const Tags = z.union([z.string().transform((tag) => [tag]), z.array(z.string())]);

app.get('/posts', validate({ query: z.object({ tag: Tags.optional() }) }), ({ query, reply }) =>
	reply(200, query.tag ?? []), // string[]
);
```

`zq` in [`@softistx/alxia-zod`](https://www.npmjs.com/package/@softistx/alxia-zod) has
ready-made coercions for this, whose input is the value a client means to
send — `{ page: 2 }` rather than `unknown`.

### Bodies

The body is read only by a `validate` given a `body` schema, by its
`content-type`:

| `content-type` | Read as |
| --- | --- |
| one a [`parser`](#body-parsers) was added for | what the parser returns |
| any containing `json` | `JSON.parse` of the text; an empty body is `undefined` |
| `multipart/form-data`, `application/x-www-form-urlencoded` | an object of its fields; a field given more than once an array; a file a `File` |
| `text/*` | the text |
| anything else | an `ArrayBuffer`, or `undefined` when there is no body |

```ts
app.post(
	'/avatar',
	validate({ body: z.object({ name: z.string(), file: z.instanceof(File) }) }),
	async ({ body, reply }) => {
		await Bun.write(`uploads/${body.name}`, body.file);
		return reply(204);
	},
);
```

### Body parsers

`parser(type, parse)` reads a `content-type` the built-in parsers do not —
a prefix, or a pattern — and is tried before them, for every route of the
app, wherever it is declared.

```ts
const app = alxia()
	.parser('application/csv', async (request) => (await request.text()).split(','))
	.post('/csv', validate({ body: z.array(z.string()) }), ({ body, reply }) => reply(200, body.length));
// POST /csv, content-type: application/csv, body "a,b,c" → 3
```

A parser that throws is a 400 with the code `unreadable_body` and the
error's message. A parser that reads past the route's
[`bodyLimit`](#body-size-bodylimit) gets a 413.

### Body size: `bodyLimit`

`listen`'s `maxRequestBodySize` caps every body the server takes. A route can
cap its own body below that limit:

| Where | Applies to |
| --- | --- |
| `bodyLimit` in a route's options | that route, whatever `bodyLimit()` was called before it |
| `app.bodyLimit(bytes)` | every route declared after it on the app, a group's included |
| `group.bodyLimit(bytes)` inside a group | the group's routes declared after it, never the app's |
| `app.bodyLimitInForce` | read-only: the `bodyLimit()` a route declared next would get, `undefined` when none; a group's app reports the one it inherits. It declares nothing |
| a plugin's routes, given to `plugin` | their own limit only: the app's `bodyLimit()` never reaches them. A `bodyLimit()` called by a plugin with no prefix of its own applies to the app's routes declared after `plugin`, as its middlewares do; a prefixed plugin's stays with its routes |

```ts
import { alxia, validate } from '@softistx/alxia';
import { z } from 'zod';

const Note = z.object({ text: z.string() });

const app = alxia()
	.bodyLimit(64 * 1024) // the app's default: 64 KiB
	.post('/notes', validate({ body: Note }), ({ body, reply }) => reply(201, body))
	.group('/import', (bulk) =>
		bulk
			.bodyLimit(4 * 1024 * 1024) // this group only: 4 MiB
			.post('/notes', validate({ body: z.array(Note) }), ({ body, reply }) => reply(200, body.length)),
	)
	.post(
		'/upload',
		{ bodyLimit: 25 * 1024 * 1024 }, // this route only: 25 MiB
		async ({ request, reply }) => {
			let bytes = 0;
			for await (const chunk of request.body ?? []) bytes += chunk.byteLength;
			return reply(200, bytes);
		},
	);
```

The limit is a whole number of bytes, 0 or more. Any other value throws a
`TypeError` when the route is declared:
`POST /upload: bodyLimit must be a whole number of bytes, 0 or more; got -1`.

How a body is held to it, without reading it whole, in three steps:

1. **Where it is refused.** The check of a declared `Content-Length` sits in
   the chain, at one place per route:
   - at the **last `bodyLimit()` in force** for a route that has none of its
     own (the app's, or the group's inside a group): the middlewares given
     to `use` before it run, the ones after it and the handler do not;
   - at the **head of a route's own middlewares** when it has a `bodyLimit`
     option, after everything given to `use`;
   - for a **plugin's route**, where the plugin declared it: the app's
     `bodyLimit()` never reaches it;
   - for the **host's routes after `plugin()`**, when the plugin has no
     prefix of its own, at the position of the plugin's own `bodyLimit()`,
     applied at the `plugin()` call: the host's middlewares between `plugin()`
     and the route do not run.

   A request with no body, a `Content-Length` that is not plain digits
   (`-1`, `1e3`, `0x10`, `8, 8`) or a chunked body is not refused there: the
   count below decides (a `Request` built in process, `app.request` or
   `app.fetch`, is the only one that can carry such a value: Bun's server
   answers 400 to it over the wire). A length exactly at the limit passes.
2. **`Content-Length` first.** A declared length over the limit is refused at
   that place without reading a byte: it throws a `ContentTooLargeError`
   there, so a middleware that stands **before** `bodyLimit()` catches it.
3. **Then a count.** Without a `Content-Length`, as with a chunked upload,
   or with a false one, the bytes are counted as they arrive. The read fails
   at the first chunk that passes the limit and the rest is never pulled. A
   body of exactly `bodyLimit` bytes is read.

The count covers every reader of the body. That means the built-in JSON,
form and text parsers, a [`parser`](#body-parsers) of the app's, a
`derive`, a middleware, and a handler that reads `ctx.request.body` as a stream, as `/upload` does
above. That handler sees a stream like any other, and the stream fails once
the count passes the limit. Measured on a 25 MiB limit through `listen`,
with 256 MiB offered: the handler read 25 MiB, the client had sent about
25.3 MiB when the request was refused, and the process grew by about 2 MiB.
[`body-limit.spec.ts`](https://github.com/softistx/alxia/blob/develop/packages/core/src/app/body-limit.spec.ts)
repeats that run: it holds the read and the growth under the limit, and the
bytes sent within 8 MiB of it.

Past the limit the request is answered with a 413:

```json
{ "error": "content_too_large", "limit": 65536 }
```

Its body is the exported `ContentTooLargeBody`. Every route under a limit
may answer it: declare it there in the OpenAPI document. A route with no limit never answers it, and reads its body as it
always has.

What the check or the read throws is a `ContentTooLargeError`, an
`HttpError` with the route's `limit`. It is a refusal, as a 400 is: a
middleware that stands **before** `bodyLimit()` (or before the route, for a
`bodyLimit` option) catches it, `refusalOf(error)` reads
`{ kind: 'body_limit', limit }`, and it may answer in another format, such
as an RFC 9457 problem. A middleware after `bodyLimit()` does not run on a
declared oversize body, so it never catches that one (it still catches the
counted refusal of a chunked body). Nobody catches it, and the answer is the
default 413.

```ts
import { alxia, defineMiddleware, problem, refusalOf, validate } from '@softistx/alxia';
import { z } from 'zod';

const limits = defineMiddleware(async (_ctx, next) => {
	try {
		return await next();
	} catch (error) {
		const refusal = refusalOf(error);
		if (refusal?.kind !== 'body_limit') throw error; // a 400, or any other error: not ours
		return problem({ type: 'urn:ietf:params:jmap:error:limit', status: 413, limit: 'maxSizeRequest' });
	}
});

const api = alxia()
	.use(limits) // before the limit, or it never sees a declared oversize body
	.post('/api', { bodyLimit: 10_000_000 }, validate({ body: z.unknown() }), ({ reply }) => reply(200, 'ok'));
// a body past 10 MB → 413, application/problem+json:
// { "type": "urn:ietf:params:jmap:error:limit", "status": 413, "limit": "maxSizeRequest" }
```

Its reply takes the default 413's place on every route under a limit; a
middleware that rethrows leaves the default 413
([Refusals in your own format](#refusals-in-your-own-format)).

A handler that streams its own response while it reads the body may have
sent its headers before the count passes the limit. In that case its
response stream fails instead of answering a 413.

## The 400

A request a `validate` refuses is answered with a 400 where the `validate`
stands, before anything after it runs, naming every issue in every part it
checks at once. `GET /users/abc?upper=maybe`, to a
route with a numeric `id` and `upper: z.enum(['yes', 'no']).optional()`:

```json
{
	"error": "validation",
	"issues": [
		{ "target": "params", "path": ["id"], "code": "invalid_type", "message": "…" },
		{ "target": "query", "path": ["upper"], "code": "invalid_value", "message": "…" }
	]
}
```

```ts
interface ValidationErrorBody {
	readonly error: 'validation';
	readonly issues: readonly ValidationIssue[];
}
interface ValidationIssue {
	readonly target: 'params' | 'query' | 'headers' | 'cookies' | 'body' | 'message';
	readonly path: readonly (string | number)[];
	readonly code: string; // the validator's own; `custom` for a vendor without one
	readonly message: string;
}
```

Two codes are the framework's: `invalid_json` (the body is not JSON) and
`unreadable_body` (a parser threw). Every route with a `validate` may
answer the 400, and its OpenAPI document says so.

### Refusals in your own format

What `validate` refuses it **throws**: a `ValidationError`, an `HttpError`
of the 400 whose `refusal` is `{ kind: 'validation', part, issues }` and
whose `body` is the default body above. A middleware before the `validate`
sees it as a rejection of `next()`, not as a 400 response; one that does not
catch it leaves the default. `refusalOf(error)` reads the refusal of a
`ValidationError` or of a `ContentTooLargeError`, and is `undefined` for any
other error:

```ts
import { alxia, defineMiddleware, problem, refusalOf, validate } from '@softistx/alxia';
import { z } from 'zod';

const problems = defineMiddleware(async (_ctx, next) => {
	try {
		return await next();
	} catch (error) {
		const refusal = refusalOf(error);
		if (refusal?.kind !== 'validation') throw error; // not a refusal, or not a 400: not ours
		return problem({
			type: 'https://example.com/problems/invalid-request',
			status: 400,
			detail: `the ${refusal.part} is invalid`,
			errors: refusal.issues.map((issue) => ({ path: issue.path, message: issue.message })),
		});
	}
});

const app = alxia()
	.use(problems) // before the routes that validate: the 400 is a problem+json
	.post('/users', validate({ body: z.object({ name: z.string().min(1) }) }), ({ body, reply }) =>
		reply(201, body),
	);
```

Give it before the `validate` — on the app with `use`, or among the route's
middlewares — and after the observers (`logger()`, `secureHeaders()`): so
the observers also see its reply: an observer settles `next()` and the error
goes on, so a `try`/`catch` catches it wherever it is declared
([Middleware](middleware.md)).

#### Refusals of some routes only

A middleware given to `use` answers the routes declared after it. To answer
the refusals of some routes alone, give the same middleware among those
routes' own, before their `validate`; the others keep the default 400:

```ts
import { alxia, defineMiddleware, problem, refusalOf, validate } from '@softistx/alxia';
import { z } from 'zod';

const asProblem = defineMiddleware(async (_ctx, next) => {
	try {
		return await next();
	} catch (error) {
		const refusal = refusalOf(error);
		if (refusal === undefined) throw error; // not a refusal: the default answer
		return problem({
			type: 'https://example.com/problems/invalid-request',
			status: refusal.kind === 'body_limit' ? 413 : 422,
			detail: refusal.kind === 'validation' ? `the ${refusal.part} is invalid` : 'the body is too large',
		});
	}
});

const app = alxia()
	.post('/users', asProblem, validate({ body: z.object({ name: z.string() }) }), ({ body, reply }) =>
		reply(201, body),
	) // a refusal here is a problem+json
	.post('/tags', validate({ body: z.object({ label: z.string() }) }), ({ body, reply }) =>
		reply(201, body),
	); // the default 400
```

This is what `onRefusal` did in 0.3, for the routes declared after it; the
handler stands in front of the `validate` it answers for, so it covers the
routes it is given to and no others.

## What the types refuse

`validate`'s schemas are checked against the path and against
`RequestSchemas`, `responds`' against the statuses, and each middleware
against what the route gives it where it stands. Each of these is a compile
error; the comment is what TypeScript reports:

```ts
// … is not assignable to type '"the path parameter `name` is not in this route's path"'
app.get('/users/:id', validate({ params: z.object({ name: z.string() }) }), ({ reply }) => reply(200));

// … '"the path parameters are read with another type than the strings they arrive as"': the path gives "7", not 7
app.get('/users/:id', validate({ params: z.object({ id: z.number() }) }), ({ reply }) => reply(200));

// … '"the path parameter `id` is not in this route's path"', for a path with no parameter
app.get('/users', validate({ params: z.object({ id: z.string() }) }), ({ reply }) => reply(200));

// … '"the path parameter `extra` is not in this route's path"', for a key the path lacks, optional or not
app.get('/users/:id', validate({ params: z.object({ id: z.string(), extra: z.string().optional() }) }), ({ reply }) => reply(200));

// 'quey' does not exist in type 'RouteOperation | RequestSchemas'
app.get('/users', validate({ quey: z.object({}) }), ({ reply }) => reply(200));

// '999' does not exist in type 'ResponseSchemas | RouteOperation'
app.get('/users', responds({ 999: z.string() }), ({ reply }) => reply(200, ''));

// a schema in the options: Type 'ZodString' is not assignable to type 'never'
app.post('/users', { body: z.string() }, auth, ({ reply }) => reply(200));

// Property 'user' does not exist on type 'RouteBase<…>': no middleware before this one added it
app.get('/me', ({ user }, next) => next({ id: user.id }), auth, ({ reply }) => reply(200));

// … '"`user` is missing from the context: add a middleware that gives it before this one"'
app.get('/me', defineMiddleware<{ user: { id: string } }>()(({ user }, next) => next({ id: user.id })), ({ reply }) => reply(200));
```

Each of these is one error, on the argument at fault: a `validate`, a
shared middleware, the options' key. A ninth middleware does not compile either: the types thread eight. A
`params` schema reads the path's parameters and no
other: every key it declares, an optional one included, must be a
parameter of the path, as a string. What `reply` refuses is on
[Replies](replies.md#with-response-schemas).

## Answered outside every route

The `use` middlewares of the app run before these answers: a guard on the
app answers a missing path with its 401, and an observer such as `logger()`
sees the 404 (`ctx.route` is `undefined` there).

| Request | Status | Body |
| --- | --- | --- |
| a path no route declares | 404 | `{ "error": "not_found" }` |
| the path that answers ([Which route answers](#which-route-answers)), by a method it does not have | 405, with `Allow` | `{ "error": "method_not_allowed" }` |
| a socket's path, without an upgrade | 426 | `{ "error": "upgrade_required" }` |

`HEAD` on a path with a `GET` and no `HEAD` of its own runs the `GET` route
and sends its headers without the body. A path with an `all` route answers
every method, and never a 405 ([Every method: `all`](#every-method-all)).

## Any Standard Schema

The core calls `~standard.validate` and nothing else. A schema written by
hand types the route like a Zod one:

```ts
import { alxia, type StandardSchemaV1, validate } from '@softistx/alxia';

const Page: StandardSchemaV1<unknown, { page: number }> = {
	'~standard': {
		version: 1,
		vendor: 'hand',
		validate: (value) => {
			const page = Number((value as { page?: unknown }).page);
			return Number.isInteger(page) && page > 0
				? { value: { page } }
				: { issues: [{ message: 'Expected a positive page', path: ['page'] }] };
		},
	},
};

const app = alxia().get('/items', validate({ query: Page }), ({ query, reply }) =>
	reply(200, query.page), // number
);
```

`InferInput<Schema>` is what a schema accepts — what a client sends, what a
handler passes to `reply` — and `InferOutput<Schema>` what it gives back.

## See also

- [Replies](replies.md): what a handler returns.
- [Middleware: which way to use](middleware.md): where `validate` and
  `responds` stand among the route's middlewares, and the order a request
  runs them in.
- [Hooks](hooks.md): `derive` and `decorate`, which run before the route's
  middlewares, and the lifecycle hooks.
- [Upgrading](../upgrading.md#050): what 0.5 removed — the forms of 0.3, a
  schema before the handler and a list of hooks — and what replaces each.
- [The app's type](types.md): `ContextOf`, and testing a route.
