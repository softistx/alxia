# GraphiQL and Apollo Sandbox

This page covers what a browser gets when it opens the endpoint — GraphiQL, Apollo Sandbox, or nothing — their options, the
`Content-Security-Policy` each loads under.

```ts
import { alxia } from '@softistx/alxia';
import { graphql } from '@softistx/alxia-graphql';
import { createSchema } from '@softistx/graxia';

const schema = createSchema()({
	typeDefs: /* GraphQL */ `type Query { hello: String! }`,
	resolvers: { Query: { hello: () => 'world' } },
});

const app = alxia().plugin((app) =>
	graphql(app, {
		schema,
		ide: Bun.env['NODE_ENV'] === 'development' && 'apollo-sandbox', // read at runtime
		sandbox: { title: 'Hello API', initialDocument: '{ hello }' },
	}),
);
// open http://localhost:3000/graphql in a browser
```

## `ide`

| `ide` | A browser's `GET` at the endpoint gets | Options |
| --- | --- | --- |
| not given (default) | GraphiQL in the serving app's dev — `alxia({ dev })`, else `NODE_ENV=development` — and no page elsewhere | `graphiql` |
| `'graphiql'` | GraphiQL, in every mode | `graphiql` |
| `'apollo-sandbox'` | [Apollo Sandbox](https://www.apollographql.com/docs/graphos/platform/sandbox), embedded | `sandbox` |
| `false` | no page: the request is answered as a GraphQL request | — |

A `GET` that accepts `text/html` gets the page: GraphiQL with or without a
`query` parameter (it opens with that query), Apollo Sandbox only without
one. Every other request is a GraphQL request, answered in JSON. A browser
sends `*/*` beside `text/html`, so where no page is served — `ide: false`,
or Sandbox with `?query=` — it gets the JSON result (or
`Must provide query string.` with no query). A client whose `Accept` allows
only `text/html` gets a [`406` with an empty
body](../troubleshooting.md#406-with-an-empty-body) instead.

Both IDEs run the schema's introspection and any operation against the
endpoint, behind the same middlewares as every other request: a guard before
the endpoint guards the page too, and a browser without a token gets the
guard's reply. By default the IDE is off outside dev; give `ide:
'graphiql'` only where you mean to publish it. Before 0.5, GraphiQL was
on in every mode.

The default follows the app's own dev flag, the one `isDev(ctx)` reads
(`alxia({ dev })`, else `NODE_ENV=development`), not `NODE_ENV` alone, and it
is read for each request: `alxia({ dev: false })` serves no page under
`NODE_ENV=development`, and `alxia({ dev: true })` serves it under
`NODE_ENV=production`. Apollo Sandbox, chosen with `ide: 'apollo-sandbox'`,
is served in every mode, like `ide: 'graphiql'`; pick it with a condition of
your own to keep it out of production.

## GraphiQL

The default, in dev. `graphiql` takes `@softistx/graxia-graphiql`'s `GraphiQLOptions` — not `true` or
`false`, which `ide` decides:

```ts
graphql(app, {
	schema,
	graphiql: {
		title: 'Users API',
		defaultQuery: '{ me }',
		headers: JSON.stringify({ authorization: 'Bearer <token>' }),
	},
});
```

Its other options are listed in the `@softistx/graxia-graphiql` documentation.

The page serves GraphiQL's script and stylesheet itself, from the endpoint
(`?graphiql-asset=<file>`): nothing loads from a third-party host. The
response carries a strict `Content-Security-Policy` that lets those files
alone load, lets no one frame the page and lets same-origin workers run
(`worker-src 'self'`, which GraphiQL 6's editors need). The policy of
`@softistx/graxia-graphiql` 0.5:

```text
default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'
```

`@softistx/graxia-graphiql` 0.4 sent `worker-src 'none'` instead and ran no worker.

## Apollo Sandbox

`ide: 'apollo-sandbox'` serves a page embedding Apollo Sandbox, pointed at
the endpoint: the page's own address without its query, read by the
browser, prefixes included. Behind a proxy that terminates TLS, the Sandbox
asks over `https` as the browser did, with no option and no
`X-Forwarded-Proto`. `sandbox` takes `SandboxOptions`:

```ts
interface SandboxOptions {
	readonly title?: string;
	readonly initialDocument?: string;
	readonly initialHeaders?: Readonly<Record<string, string>>;
	readonly includeCookies?: boolean;
}
```

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `title` | `string` | `'Apollo Sandbox'` | The page's `<title>`. |
| `initialDocument` | `string` | none | The operation the Sandbox opens with. |
| `initialHeaders` | `Record<string, string>` | none | Headers every operation sends, shown and editable in the Sandbox. |
| `includeCookies` | `boolean` | `true` | Whether operations send the browser's cookies, such as a session cookie. |

```ts
graphql(app, {
	schema,
	ide: 'apollo-sandbox',
	sandbox: {
		title: 'Users API',
		initialDocument: '{ me }',
		initialHeaders: { 'x-tenant': 'acme' },
		includeCookies: false,
	},
});
```

The endpoint shown in the Sandbox is not editable. Every value is escaped
into the page's HTML and script, so a title or document from configuration
cannot break out of it.

The page loads the Sandbox's script from Apollo's CDN and frames
`sandbox.embed.apollographql.com`; it is sent with `sandboxContentSecurityPolicy()` from `@softistx/graxia-graphiql`:

```text
default-src 'self'; script-src 'self' 'unsafe-inline' https://embeddable-sandbox.cdn.apollographql.com; style-src 'self' 'unsafe-inline'; frame-src https://sandbox.embed.apollographql.com; img-src 'self' data: https:; connect-src 'self'
```

## With `@softistx/alxia-secure-headers`

`@softistx/alxia-secure-headers` keeps a header a response already has, so the
IDE's policy survives it and every other route keeps the strict one. A middleware
of your own that **overwrites** `Content-Security-Policy` on every
response blocks the IDE's scripts, and the page stays blank: set it only
when the response has none.

```ts
import { alxia, defineMiddleware, settle, withHeaders } from '@softistx/alxia';

const defaultPolicy = defineMiddleware(async (ctx, next) =>
	withHeaders(await settle(ctx, next()), (headers) => {
		if (!headers.has('content-security-policy'))
			headers.set('content-security-policy', "default-src 'self'");
	}),
);

const app = alxia()
	.use(defaultPolicy)
	.plugin((app) => graphql(app, { schema }));
```

## See also

- [Mounting the endpoint](endpoint.md): which middlewares run before the page.
- [Troubleshooting](../troubleshooting.md#the-ide-page-is-blank): a blank IDE page.
