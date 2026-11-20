# API docs

`apiDocs` serves the OpenAPI document and an interactive page for it. It is
a plugin: one line, no configuration, and nothing added to your
dependencies.

```ts
import { alxia } from '@softistx/alxia';
import { apiDocs } from '@softistx/alxia-openapi';
import spec from '../openapi.yaml'; // Bun imports YAML, and bundles it

export const app = alxia().plugin(apiDocs({ spec }));
```

| Route | Answers |
| --- | --- |
| `GET /docs` | the interactive page |
| `GET /docs/openapi.yaml` | the document |
| `GET /docs/openapi.json` | the same, as JSON |

It is for the REST side of an app, the document you wrote first
([Spec first](spec-first.md)). A GraphQL endpoint has its own explorer: see
[Beside a GraphQL endpoint](#beside-a-graphql-endpoint).

## The spec

`spec` is one of:

- the document as an object. Import it: Bun reads a `.yaml` or `.json`
  import as an object, and `bun build` bundles it, so the app a Dockerfile
  builds into `dist/` alone still has it. This is the form to start with;
- a path to a YAML or JSON file, read once, when `apiDocs` is called. A
  relative path is looked up from the working directory of the process, so
  the file must ship beside the app: a bundled app whose image holds
  `dist/` alone throws at startup. The file is parsed with Bun's own YAML
  support (`Bun.YAML`), so there is no parser to install, and a YAML file
  is served as written, comments included.

A file that is missing, does not parse, or has no `openapi` version throws a
`TypeError` at startup, naming `apiDocs()`, rather than serving a blank page
([troubleshooting](../troubleshooting.md#typeerror-apidocs-cannot-read-the-spec-)).

## Options

```ts
apiDocs({
	spec, // import spec from '../openapi.yaml'
	path: '/reference', // default '/docs'; the files are at /reference/openapi.yaml and .json
	ui: 'swagger', // 'scalar' (default) or 'swagger'
	title: 'Todos API', // default: the document's info.title
	servers: [{ url: 'http://localhost:3000', description: 'local' }],
	enabled: Bun.env.NODE_ENV === 'development', // default true
});
```

- **`path`** starts with `/` and does not end with one. In an app with a
  prefix, `alxia({ prefix: '/api' })`, the routes are under it, as any
  plugin's: `GET /api/docs`.
- **`ui`** is [Scalar](https://scalar.com) or
  [Swagger UI](https://swagger.io/tools/swagger-ui/).
- **`servers`** replaces the document's `servers`, in the page and in both
  files: the page's "Try it out" then calls the server you name, such as
  localhost in development.
- **`enabled: false`** mounts nothing and reads nothing, so the file may be
  absent. Read the environment at runtime, with `Bun.env`, as above, never
  `process.env.NODE_ENV`: `bun build` replaces that with the mode of the
  build, so a bundle built without it would serve the page in production.

## The document is public unless you guard it

Mounted as above, the page and the document answer anyone who can reach the
app, as every route does. To keep them behind a login, give the guard to
`use('/docs', …)` before the plugin: it runs on the three routes, and on
nothing else.

```ts
import { alxia } from '@softistx/alxia';
import { apiDocs } from '@softistx/alxia-openapi';
import spec from '../openapi.yaml';
import { requireAdmin } from './auth'; // your own middleware

export const app = alxia()
	.use('/docs', requireAdmin)
	.plugin(apiDocs({ spec }));
```

Or mount it in a group, after the guard; its routes then move under the
group's prefix, `/internal/docs`:

```ts
const app = alxia().group('/internal', (g) =>
	g.use(requireAdmin).plugin(apiDocs({ spec })),
);
```

## Where the page's code comes from

The page is one small HTML file, and the interface loads from
`cdn.jsdelivr.net`: Scalar's `@scalar/api-reference` or `swagger-ui-dist`,
each at the exact version this release of the package was written for, with
a `sha384` integrity hash, so a changed file does not run. The browser needs
to reach the CDN; the server does not. Upgrading the interface is a release
of `@softistx/alxia-openapi`, not a surprise.

## With `secureHeaders`

`secureHeaders` gives a page that needs scripts a problem: its default
policy, `default-src 'none'`, blocks the CDN. `apiDocs` settles it on the
page: **the docs page sets its own `Content-Security-Policy`**, and
`secureHeaders` keeps a header a route set (as `@softistx/alxia-graphql`'s IDE does),
so the two work together with no option on either side, with or without
`nonce: true`:

```ts
import { secureHeaders } from '@softistx/alxia-secure-headers';

const app = alxia()
	.use(secureHeaders({ nonce: true }))
	.plugin(apiDocs({ spec }));
// /docs: its own policy. Every other response: secureHeaders' policy, a nonce included.
```

The policy is written for this page and is fresh for each response: scripts
from the pinned version's folder on `cdn.jsdelivr.net` alone
(`/npm/@scalar/api-reference@<version>/` or `/npm/swagger-ui-dist@<version>/`)
and, for Swagger UI's one inline script, a nonce the page makes itself;
styles from that folder and inline ones (both UIs inject styles); images
over `https:` and `data:`; fonts from `data:` and, for Scalar, its own
`fonts.scalar.com`; `connect-src` to `'self'` — the spec — and the origin
of each absolute `servers` URL of the document (or of the `servers`
option), which "Try it out" calls; no frames, no base URI, no forms. A
server URL with a template (`https://{region}.example.com`) names no
origin: give the `servers` option the URLs the page may call.

Scalar is configured to reach none of its own services: its AI agent
("Ask AI"), its MCP generator, the developer tools that share or deploy the
document on scalar.com, and its telemetry are off. The policy of the rest of the app
is untouched, so the strict one keeps guarding your API.

## `matchesSpec` ignores the docs routes

The page and the files are not operations of the document, and
`matchesSpec` leaves them out by itself, in `extra` and under `strict`:

```ts
matchesSpec(app, operations, { strict: true }); // the three docs routes are not listed
```

`isApiDocsRoute(route)` says whether `apiDocs` declared a route, for a check
of your own, and composes with `exclude`:

```ts
matchesSpec(app, operations, {
	strict: true,
	exclude: (route) => isApiDocsRoute(route) || route.path === '/health',
});
```

## Beside a GraphQL endpoint

`apiDocs` is for the REST and OpenAPI side. A GraphQL API's explorer is
[GraphiQL](https://github.com/softistx/alxia/tree/develop/packages/graphql/docs) (`@softistx/graxia-graphiql`),
served by `@softistx/alxia-graphql` at the endpoint itself: open `/graphql` in a
browser. The two live in one app, behind the same middlewares:

```ts
import { alxia } from '@softistx/alxia';
import { graphql } from '@softistx/alxia-graphql';
import { apiDocs, matchesSpec } from '@softistx/alxia-openapi';
import { secureHeaders } from '@softistx/alxia-secure-headers';
import { createSchema } from '@softistx/graxia';
import spec from '../openapi.yaml';
import { operations } from './generated/alxia';

const schema = createSchema()({
	typeDefs: /* GraphQL */ `type Query { hello: String! }`,
	resolvers: { Query: { hello: () => 'world' } },
});

const dev = Bun.env.NODE_ENV === 'development'; // at runtime: bun build inlines process.env.NODE_ENV

export const app = alxia()
	.use(secureHeaders())
	.route(operations.listTodos, ({ reply }) => reply.ok([])) // REST, from openapi.yaml
	.plugin((app) => graphql(app, { schema })) // POST and GET /graphql; GraphiQL in dev alone
	.plugin(apiDocs({ spec, enabled: dev })); // GET /docs

// the REST routes against the document: the GraphQL endpoint is not one of its operations
matchesSpec(app, operations, {
	strict: true,
	exclude: (route) => route.path === '/graphql',
});
```

- `/docs` documents the REST operations only; the GraphQL schema is its own
  document, explored at `/graphql`.
- Each page sets its own `Content-Security-Policy`; `secureHeaders` keeps
  both, and guards the rest.
- `apiDocs` leaves its own routes to `matchesSpec`; under `strict`, the GraphQL
  endpoint is excluded by its path, as above.
