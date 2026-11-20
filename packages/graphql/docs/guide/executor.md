# Running operations in process

`graphqlExecutor(options)` runs a query or a mutation inside the process,
without a route or a socket. Use it when the caller is not a browser: an MCP
tool that serves GraphQL to a model, a background job, a script. It builds the
same graxia as `graphql()` from the same options, so the plugins, the token and
nesting limits, the parse cache and the masking of errors apply as they do on
the route. The server context is the one you pass.

```ts
import { graphqlExecutor } from '@softistx/alxia-graphql';

const execute = graphqlExecutor({
	schema,
	plugins: [useAuth()], // the route's plugins, minus the HTTP-only ones
	maxTokens: 5_000,
	logging: 'warn',
});

const { data, errors } = await execute(
	{
		query: 'query ($id: ID!) { user(id: $id) { name } }',
		variables: { id: '1' },
	},
	{ viewer, services }, // what a resolver reads as its context
	{ signal }, // optional: stops the operation, as a client leaving does
);
```

## What it takes

| Argument | |
| --- | --- |
| `request` | `{ query, operationName?, variables? }` |
| `context` | the server context: what the resolvers read, in place of what the app's middlewares would have built. Typed by `graphqlExecutor<ServerCtx>` |
| `call.signal` | an `AbortSignal` that stops the operation |

It answers `{ data?, errors? }`, plain JSON as the endpoint's body would be:
a GraphQL error is in `errors`, not thrown. An aborted `signal` does not reject: see below.

## Aborting

An aborted `signal`, before the call or while the operation runs, resolves to
`{ errors: [{ message: 'The operation was aborted.', extensions: { code: 'OPERATION_ABORTED' } }] }`
with no `data`. It never rejects, and `context.signal` aborts so a resolver
can stop its work. Errors come back as plain objects, not `GraphQLError`
instances.

```ts
const result = await execute({ query }, context, { signal: AbortSignal.timeout(2_000) });
if (result.errors?.[0]?.extensions?.code === 'OPERATION_ABORTED') retryLater();
```

## Its options

`schema`, `plugins`, `maskErrors` (on by default), `limits` (`tokens` 15 000,
`nesting` 1 000), `caches` (`parse`: 1 024 documents; `false` for none) and
graxia's other options. Not `path`, `ide`, `ws`, `bodyLimit`, `csrf` or `cors`:
they belong to a route. CSRF is off for the executor, since there is no
browser request to forge, while the route has it on by default.

## What it does not do

- It does not run the app's middlewares (`use(...)`): the context is what you
  pass. Build it as the middlewares would.
- A plugin that only makes sense over HTTP (a check of a client header,
  `cache-control: no-store`) goes in the route's `plugins` and not in the
  executor's. Share the rest in one array.
- It runs queries and mutations. A subscription is answered with an error
  whose code is `SUBSCRIPTION_NOT_SUPPORTED`.
- Its parse cache is its own, apart from the route's.
- It holds a graxia instance: `await executor.dispose()` when you are done
  (a test's `afterAll`, a job's shutdown). A call after it rejects.

See also: [Plugins and options](plugins.md), [the typed context](context.md).
