# Testing the endpoint

`graphqlClient` sends an operation to an app's GraphQL endpoint in process,
through `app.fetch`: no port, no server, and the whole chain in play (the
app's middlewares, its body limit, graxia's plugins). It is a helper for
specs, so it lives in its own subpath, `@softistx/alxia-graphql/testing`: the main
entry stays what an app ships, and a production bundle never carries it.

```ts
import { expect, test } from 'bun:test';
import { graphqlClient } from '@softistx/alxia-graphql/testing';
import { app } from './app';

test('hello', async () => {
	const { status, data, errors } = await graphqlClient(app).query(
		'query ($name: String!) { hello(name: $name) }',
		{ variables: { name: 'Ada' } },
	);
	expect(status).toBe(200);
	expect(errors).toBeUndefined();
	expect(data).toEqual({ hello: 'hello Ada' });
});
```

## What `app` can be

`graphqlClient` calls `app.fetch(request)`, so `app` is an alxia app or anything
with a `fetch(Request)` that answers a `Response`: a graxia instance (`createGraxia`), a
handler of your own, a stub.

```ts
const client = graphqlClient({ fetch: (request) => graxia.fetch(request) });
```

## The result

`query` resolves to `{ status, data?, errors?, response }`:

| field | |
| --- | --- |
| `status` | the HTTP status: 200 for a GraphQL answer, errors included; 400 for a request graxia refuses under `application/graphql-response+json` (200 under `application/json`, the client's default), 401 or 403 from a guard or the CSRF check; a 413 over a body limit (`BODY_TOO_LARGE`) and a 415 are the same under either `Accept` |
| `data`, `errors` | the JSON body's own, each unset when the body has none |
| `response` | the `Response`, its body unread: `headers`, `ok` |

A GraphQL error is an entry of `errors`, never a rejection. A body that is
not JSON (a 404) leaves `data` and `errors` unset: read `status`. A graxia refusal such as a 413 is JSON: read `errors[0].extensions.code`.

## Headers

`graphqlClient(app, { headers })` sends them with every query, which is
where a token goes; a call's `headers` are added to them, and replace one of
the same name:

```ts
const ada = graphqlClient(app, { headers: { authorization: `Bearer ${token}` } });

expect((await ada.query('{ me { name } }')).data).toEqual({ me: { name: 'Ada' } });

const anonymous = await ada.query('{ me { name } }', { headers: { authorization: '' } });
```

## A custom path

`path` is the endpoint's, `/graphql` by default:

```ts
const client = graphqlClient(app, { path: '/api/graphql' });
```

## Variables and operation names

```ts
await client.query(document, { variables: { id: '1' }, operationName: 'GetNote' });
```

`TData` and `TVars` are the result's and the variables' types, and default
to `unknown` and `Record<string, unknown>`; name them when the document is a
string: `client.query<{ me: { name: string } }>('{ me { name } }')`.

## A typed document

A `TypedDocumentNode`, as GraphQL Code Generator's `typed-document-node`
plugin writes it (`@graphql-typed-document-node/core`), or `graphql`'s own
`TypedQueryDocumentNode`, is printed to a string, and gives `data` and
`variables` their types, with no extra dependency:

```ts
import type { TypedQueryDocumentNode } from 'graphql';
import { parse } from 'graphql';

const Hello = parse('query Hello($name: String!) { hello(name: $name) }') as TypedQueryDocumentNode<
	{ hello: string },
	{ name: string }
>;

const { data } = await client.query(Hello, { variables: { name: 'Ada' } });
data?.hello; // string
// client.query(Hello, { variables: { name: 1 } }); // compile error
```

## GET

`method: 'GET'` puts the operation in the URL instead of a JSON body:
`query`, `operationName`, and `variables` and `extensions` as JSON. Set it
per call, or for every call with `graphqlClient(app, { method: 'GET' })`; a
call's own `method` wins.

```ts
const { data } = await client.query('query ($name: String) { hello(name: $name) }', {
	method: 'GET',
	variables: { name: 'Ada' },
});
```

A `GET` has no `Content-Type`.

## Persisted operations

`persisted` is the hash of an operation the app registered. It is sent as
Apollo's `extensions.persistedQuery: { version: 1, sha256Hash }`, the shape
graxia's `trustedDocuments` reads. With no document, only the hash is
sent, so an app in `strict` mode can be tested; `TData` is yours to name,
since nothing types it:

```ts
const result = await client.query<{ notes: { text: string }[] }>({
	persisted: '5f1bb2a0c2a0',
	variables: { first: 10 },
	method: 'GET', // or the default POST
});
```

With a document too, both are sent (Apollo's automatic persisted queries
register one that way, when `trustedDocuments.apq` is on). An unknown hash is
the server's own answer, not a client error: `errors[0].message` is
`PersistedQueryNotFound` (code `PERSISTED_QUERY_NOT_FOUND`), or
`PersistedQueryNotSupported` with `apq` off; a document sent to an app in
`strict` mode is `Only persisted documents are allowed.`
(`PERSISTED_QUERY_ONLY`).

An app that names an operation by an **id** in an extension of its own
(a custom `extractPersistedOperationId`) is sent that extension: `extensions`
is sent as given, and counts as a call with no document.

```ts
await client.query({ extensions: { documentId: 'abc123' } });
```

## CSRF

A `GET` carries graxia's CSRF header, `x-graphql-csrf: 1`, by default, so a
spec passes on an app that keeps `csrf` on (graxia's default). A JSON `POST`
needs none (a browser preflights that content type) and is sent without.

An app that lists its own header (`csrf: { requireHeader: ['x-my-app'] }`)
names it in `csrfHeader`; `false` sends none, to test the refusal. A header
you set in `headers` or in a call is kept.

```ts
graphqlClient(app); // GET sends x-graphql-csrf
graphqlClient(app, { csrfHeader: 'x-my-app' });
const refused = await graphqlClient(app, { csrfHeader: false }).query('{ me { name } }', { method: 'GET' });
expect(refused.status).toBe(403); // CSRF_HEADER_REQUIRED
```

## Not covered

A subscription over server-sent events or a socket, a form-encoded `POST`
and a batch are not sent by it; use `app.request` for those (the
[recipe](https://github.com/softistx/alxia/blob/develop/docs/recipes/graphql-api.md#6-test-it-in-process)
reads a stream, and checks the 415 a form gets).
