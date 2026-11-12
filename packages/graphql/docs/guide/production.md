# Harden a GraphQL API for production

A GraphQL endpoint mounted as in [the endpoint guide](endpoint.md) works. What a GraphQL API exposed to the internet also
needs is not in a schema: one request can ask for a great deal, nothing says
who may ask how often, and the defaults that help a developer help an
attacker. Seven points, each a few lines, from the
[GraphQL API recipe](https://github.com/softistx/alxia/blob/develop/docs/recipes/graphql-api.md),
whose files they are (`src/context.ts` holds the base, which each app builds on with `base.fork()`). Add the packages the snippets use:

```sh
bun add @alxia/rate-limit @envelop/depth-limit @graphql-yoga/plugin-csrf-prevention @graphql-yoga/plugin-persisted-operations
```

## Rate limit the endpoint

`@alxia/rate-limit` goes to `use` before the endpoint, and counts the
requests to it. Key it by the viewer, so one user's allowance is theirs
wherever they connect from, and by the client's address for an anonymous
request. Behind a proxy, the address is the proxy's unless the app reads the
header it appends to, with core's `forwardedIp`, which never believes the
entries the client wrote (the recipe's base reads the number of proxies from
`PROXY_HOPS`):

```ts
import { alxia, forwardedIp } from '@alxia/core';

const base = alxia({ ip: forwardedIp({ trusted: 1 }) }); // one proxy in front
```

```ts no-check
// file: src/limits.ts
import { rateLimit } from '@alxia/rate-limit';
import type { UserRecord } from './store';

// What is counted: the viewer's id, else the client's address. `undefined`
// is not counted: with no address (a request made in process, with no
// socket) there is nothing to count.
export const keyOf = ({ viewer, ip }: { viewer: UserRecord | null; ip: string | undefined }) =>
	viewer ? `user:${viewer.id}` : ip && `ip:${ip}`;

// `max` requests a minute for each key. Past it, a 429 with `Retry-After`.
export const limitTo = (max: number) =>
	rateLimit<{ viewer: UserRecord | null }>({ limit: max, windowMs: 60_000, key: keyOf });
```

**One HTTP request is not one operation.** A client may send an array of
operations in a single `POST` when `batching` is on, and a document may ask
for a hundred fields, or the same expensive field a hundred times under
aliases. The limit counts the request: keep `batching` off, or give it a
small `limit`, and count the fields that matter with the next point.

## Count a field, not a request

A sign-in selected 300 times under aliases is one HTTP request and 300
credential guesses. `fieldRateLimit` counts every selection of the fields you
name (aliases, inline fragments and fragment spreads expanded; a fragment
spread twice counts twice) and consumes that cost on a limit keyed by the
client, before the operation runs.

```ts
// file: src/field-limits.ts
import { fieldRateLimit, limitFromStore } from '@alxia/graphql';
import { MemoryStore } from '@alxia/rate-limit';

const store = new MemoryStore();

// `signIn` selected N times costs N: 5 a minute for each client address.
export const fieldLimits = fieldRateLimit({
	code: 'TOO_MANY_ATTEMPTS', // optional: RATE_LIMITED by default
	fields: {
		signIn: {
			limit: limitFromStore(store, { limit: 5, windowMs: 60_000 }),
			single: true, // and a document writing it twice is refused outright
		},
	},
});
```

Give it to `graphql(app, { plugins: [fieldLimits] })`, **first** in the list.
The check runs in the plugin's `onExecute`, so a plugin after it that replaces
the execute function does not drop it, but a plugin before it that does would
change what it sees. Past the limit the operation does not run: a 429 whose
error has `code: 'RATE_LIMITED'` and `extensions.retryAfter` in seconds, with
the `Retry-After` header. A field with `single: true` written more than once
(a selection reached twice with the same response key and arguments counts
once) is a 400 `FIELD_SELECTED_ONCE`, and nothing is consumed.

| Option | Default | Effect |
| --- | --- | --- |
| `fields` | required | field name (at any depth) to its limit, or `{ limit, single? }` |
| `key` | `ctx.ip` | who is counted, from the context; `undefined` counts nothing (a call in process has no address) |
| `ipv6Prefix` | none | the default key becomes the IPv6 network of `ctx.ip`, its first `ipv6Prefix` bits (0 to 128), as in [`rateLimit`](https://github.com/softistx/alxia/blob/develop/packages/rate-limit/docs/guide.md#ipv6prefix); throws with a `key` |
| `code` | `RATE_LIMITED` | the `extensions.code` of the over-limit refusal |

A limit is any `{ consume(key, cost) }` answering `{ allowed, retryAfter }`
(milliseconds). The key it receives is `<field>:<client>`, so two fields never
share a count. Two ways to build one:

```ts no-check
// An @alxia/rate-limit store (the memory store, or redisStore for many processes):
// one consume per unit of cost, stopped at the first refusal. A store that
// declares its own policy needs none here, and one that differs is an error.
const fromStore = limitFromStore(store, { limit: 5, windowMs: 60_000 });

// A @softistx/redis bound limit, which takes the cost itself. `handle` is the
// wired Redis handle of your app (see @alxia/redis), `signIn` a limit defined on it.
const fromRedis = {
	consume: (key: string, cost: number) =>
		handle.limits.signIn.consume({ ip: key }, cost),
};
```

What to know when you pick a limit:

- **Partial charge.** Every unit the store accepted before a refusal stays
  spent, and fields are charged in the order the document selects them:
  earlier fields stay charged when a later one is refused.
- **Round trips.** `limitFromStore` calls the store once per unit, so one
  selection count of N makes up to `limit + 1` calls (a refusal stops it).
  With a large limit on a Redis store, use the cost-taking limit above.
- **What is counted.** Selections in the document as written: a list parent
  costs 1 however long the list, `@skip` and `@include` are not evaluated,
  selections that merge at execution still count each, and a field matches by
  name on any type.
- **Batching.** Each operation of a batch is checked on its own. A refused
  element is an error in an array answered 200, and there is no `Retry-After`
  header: read `extensions.retryAfter`.
- **No address, no count.** `graphqlExecutor` has no `ip` in its server
  context unless you give one, so a field is counted there only when `key` is
  given.
- Subscriptions are not counted.

## Limit depth and complexity

`useDepthLimit` from `@envelop/depth-limit` refuses a document nested deeper
than `maxDepth` before it executes
([Yoga's plugins](yoga.md#plugins) shows
it beside the others). Depth is one dimension: aliases, list sizes and
fragments multiply the work at a depth that is allowed, so give every list
argument a maximum in the schema, and add a cost plugin when a client
may write its own documents.

```ts
// file: src/depth.ts
import { useDepthLimit } from '@envelop/depth-limit';

// A document nested deeper than `maxDepth` is refused at validation, before
// a resolver runs: a 200 with `errors`, GraphQL's own format.
export const depthLimit = (maxDepth: number) => useDepthLimit({ maxDepth });
```

## Introspection off in production

Introspection hands anyone the whole schema, the fields you meant to keep
quiet included. GraphiQL needs it, so it follows the same switch: on in
development, off everywhere else. `isDev(context)` is the `ide`'s own test
(`alxia({ dev })`, else `NODE_ENV=development`), and the plugin adds
graphql-js's rule that refuses `__schema` and `__type` otherwise.

```ts
// file: src/introspection.ts
import { isDev } from '@alxia/core';
import { NoSchemaIntrospectionCustomRule } from 'graphql';
import type { Plugin } from 'graphql-yoga';

export const introspectionOnlyInDev: Plugin = {
	onValidate({ addValidationRule, context }) {
		if (!isDev(context)) addValidationRule(NoSchemaIntrospectionCustomRule);
	},
};
```

This hides the schema from a client that asks, not from one that guesses
field names: it is not authorisation. Yoga's error suggestions ("Did you
mean…") also leak names; the plugin `@escape.tech/graphql-armor-block-field-suggestions`
removes them.

## Masked errors

Yoga masks errors by default (`maskedErrors: true`): an `Error` a resolver
throws reaches the client as `Unexpected error.`, with its message and stack
kept on the server. Leave it on. To tell the client something, throw a
`GraphQLError`, whose message is shown, with an `extensions.code` the client
can switch on; `extensions.http.status` puts the same refusal on the HTTP
status too (the [layers of an auth error](https://github.com/softistx/alxia/blob/develop/docs/recipes/graphql-api.md#auth-errors-in-three-layers)).

```ts
// file: src/errors.ts
import { GraphQLError } from 'graphql';

// What a client may read: a stable `code`, and a message meant for people.
export function invalid(message: string, field: string): GraphQLError {
	return new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT', field } });
}

export function notFound(what: string): GraphQLError {
	return new GraphQLError(`No ${what}`, { extensions: { code: 'NOT_FOUND', http: { status: 404 } } });
}
```

## Cap what a request costs

Yoga parses a document before any resolver guard runs, and a parsed
document stays in a cache. Both are bounded by default, by the document's
**tokens**: the words, names and punctuation the parser reads. Measured on
graphql 16 and 17, a parsed token costs between 178 and 509 bytes of heap
whatever its shape (4 000 aliases, one-character fields, nested lists,
directives), where the cost per character swings from 58 to 254. So the
count of tokens is the weight, and 512 bytes per token the upper estimate: a
document of 15 000 tokens parses to 7.7 MB at most (15 000 × 512 B); a
measured heavy document of about 12 000 tokens weighs about 6 MB.

The cache weighs a document as its tokens (comments included) × 512 B, plus
4 B per source character, plus 32 B per source character of string literals
with escapes (`\n`, `\u00e9`), whose value graphql 16 builds as a rope; or
36 B per character in all when the document has no locations (`noLocation`),
since nothing then tells where the strings are. A location-less document of
1 MB weighs over 8 MiB and is not cached. The weight is an estimate by
design, not an exact measure.

Yoga's validation results for a cached document (up to about 100 errors
each) sit outside the weight, bounded at roughly 70 KB per document.

`maxTokens` does not count comments, yet a
parsed document keeps all of them alive: a 750 KB body of `#` lines holds
about 19.6 MB (one `#` per line, `#\n`: each comment becomes a token the
document keeps), so it weighs more than the cache keeps and is parsed again
each time instead of cached.

- **`maxTokens`, 15 000 by default** (Apollo Router's own limit). The
  introspection query is 163 tokens and a large screen query with its
  fragments a few thousand, so a client written for a federated graph passes.
  A longer one is
  refused before it runs, as any document the parser cannot read is:
  `GRAPHQL_PARSE_FAILED`, `Syntax Error: Document contains more than 15000
  tokens. Parsing aborted.` (graphql 16 words it `more that`), HTTP 400 under
  `application/graphql-response+json` and 200 under `application/json`,
  never logged. It applies to `POST`, `GET`, each operation of a batch and
  each operation over WebSocket. `maxTokens: false` turns it off; a plugin of
  yours that sets its own parse function replaces it.
- **`maxNesting`, 1 000 by default.** graphql-js parses by recursion, so a
  document nested a few thousand levels deep (`{ a { a { …`, `[[[…`) overflows
  the stack while it is still well under `maxTokens`, and would answer a 500
  `Unexpected error.` and log it. alxia scans the source for the nesting of
  `{`, `(` and `[` first, linearly and ignoring strings, block strings and
  comments, and refuses a deeper document as `GRAPHQL_PARSE_FAILED`,
  `Syntax Error: Document is nested more than 1000 levels deep. Parsing
  aborted.`, with the same status and no log as `maxTokens`. A document that
  overflows the stack anyway (`maxNesting: false`, or a limit raised too far)
  is refused as `Syntax Error: Document is nested too deeply to parse.`
  `maxNesting: false` turns the scan off; a real query nests a dozen levels.
  It counts `{`, `(` and `[` together, arguments and lists included, so it
  is not a selection-depth rule; use a validation rule for that
  ([Limit depth and complexity](#limit-depth-and-complexity)).
- **`parseCache`**, a least-recently-used cache per endpoint, weighed in
  bytes: `maxBytes` (64 MiB), `max` documents (1 024) and `ttl` (one hour).
  A document heavier than an eighth of `maxBytes` is not kept and is parsed
  again each time. Yoga's own cache holds up to 1 024 documents whatever their
  size, which is gigabytes for distinct large queries. `parseCache: false`
  keeps nothing. An app with its own cache store gives Yoga's
  `parserAndValidationCache`, which replaces this one, and must bound it
  too; giving both throws where `graphql()` is declared.

```ts
graphql(app, {
	schema,
	maxTokens: 20_000,
	parseCache: { maxBytes: 32 * 1024 * 1024 },
});
```

### The body

Yoga reads the whole body of a `POST` before it parses it, so a megabyte of
JSON costs a megabyte of memory. The `POST` route has a body limit, counted
as the bytes arrive:

- **`bodyLimit`, 1 MiB by default.** Give the option to `graphql()`, or
  declare core's `bodyLimit(bytes)` before it: that limit is kept as it is,
  and the option wins over it. A query is a few kilobytes, so for an API that
  takes no uploads, 100 KiB is generous. A mutation that takes a file by
  `multipart` needs a larger limit, in the option. A plugin app mounted
  under a prefix keeps the limit of its own scope; the outer app's
  `bodyLimit()` does not reach it.
- **The 413.** Yoga would report a body it could not read as `400`, `POST
  body sent invalid JSON.`; `@alxia/graphql` throws core's
  `ContentTooLargeError` again instead, so a client gets the 413 a plain
  route answers, in the app's error format (`application/problem+json` under
  `errors: 'problem'`), with a `Content-Length` or without one (a chunked
  body). A declared `Content-Length` over the limit is refused by core
  where `bodyLimit()` stands, before Yoga runs: that 413 carries no header
  Yoga's plugins set. A chunked body is refused at the read, by the
  endpoint, and that 413 carries the headers Yoga's plugins set, such as a
  `Cache-Control: no-store` from an `onResponse` hook. Headers merge by
  name: `Vary` is merged with the app's own, `Set-Cookie` is appended, and any
  other header Yoga sets overwrites the app's header of the same name (Yoga's
  `Content-Type`, `Content-Length`, `Content-Encoding` and `Transfer-Encoding`
  are never carried). A form-urlencoded or
  `application/graphql` body past the limit is refused the same way and logs
  nothing. Whatever else Yoga cannot parse is still its 400, and its
  parser's own error is never sent (`extensions.originalError` is removed).
- **Order.** A declared `Content-Length` over the limit is refused where
  `bodyLimit()` stands: the middlewares declared before it run, the ones
  after it do not. When the endpoint's own `bodyLimit` option sets the limit,
  the check stands at the head of the endpoint's steps, after every
  middleware declared before it. A chunked body is read by the endpoint, after
  every middleware, `bodyLimit()` included. Declare the cheap observers
  first and the costly middlewares (a session lookup, a database call) as
  late as you can. A refusal answered before Yoga runs cannot carry Yoga's
  headers: set the ones every response needs in a middleware.

```ts
graphql(app, {
	schema,
	maxTokens: 20_000,
	parseCache: { maxBytes: 32 * 1024 * 1024 },
	bodyLimit: 100 * 1024,
});
```

## CSRF for a cookie-authenticated API

A bearer token in a header cannot be sent by another site's form. A
**cookie** can: a page on another origin may make the browser `POST` the
cookie to `/graphql`. `SameSite=Lax` on the cookie is the first line (a
cross-site `POST` does not carry it); two more close the rest.

- Yoga's CSRF prevention plugin refuses a request without a custom header
  (`x-graphql-yoga-csrf` by default): a browser cannot add one to a request
  across origins without a CORS preflight, which `@alxia/cors` answers only
  for the origins you named.
- Require `application/json` on a `POST`, which an HTML form cannot send. Yoga
  also accepts a form-encoded `POST` and a `GET` query, the two a form or a
  link can make, so this is a middleware before the endpoint.

```ts
// file: src/csrf.ts
import { defineMiddleware, HttpError } from '@alxia/core';
import { useCSRFPrevention } from '@graphql-yoga/plugin-csrf-prevention';

export const csrf = useCSRFPrevention({ requestHeaders: ['x-csrf'] });

// A POST that is not JSON is refused with a 415 before Yoga reads it.
export const jsonOnly = defineMiddleware(async ({ request }, next) => {
	if (request.method === 'POST' && !request.headers.get('content-type')?.startsWith('application/json')) {
		throw new HttpError(415, { error: 'unsupported_media_type' });
	}
	return next();
});
```

`@alxia/graphql` ships the origin check as a Yoga plugin, `sameOrigin`. It
answers 403 `FORBIDDEN` (no CORS header, `cache-control: no-store`) before
anything is parsed when the request has an `Origin` that is not the
endpoint's own host (`Origin: null` included), or when a `POST` is not
`application/json`. A request with no `Origin`, which is not a browser, passes.
List it first:

```ts
import { alxia } from '@alxia/core';
import { graphql, sameOrigin } from '@alxia/graphql';
import { createSchema } from 'graphql-yoga';

const schema = createSchema({
	typeDefs: 'type Query { ping: String }',
	resolvers: { Query: { ping: () => 'pong' } },
});

graphql(alxia(), {
	schema,
	plugins: [
		sameOrigin({
			// Behind a proxy that rewrites the host, or a trusted sibling:
			allow: ['https://app.example.com'],
			// json: false lets form-encoded POSTs through; refuse: (request) => Response
			// chooses the answer.
		}),
	],
});
```

It compares hosts, not origins, because behind a TLS-terminating proxy
`request.url` may say `http` while the browser's `Origin` says `https`. Use it
beside `SameSite` on the cookie. For a `POST` it replaces the `jsonOnly`
middleware above (a 403 instead of a 415). A request with no `Origin`, such as
a cross-site `GET` navigation, passes, which the custom header would block. An
origin served by Yoga's `cors` option must also be listed in `allow`, or its
preflight is refused.

## Persisted operations, briefly

A client that sends only the hash of an operation it registered at build
time cannot send any other: the strongest limit on what it can ask. Yoga's
[persisted operations plugin](https://the-guild.dev/graphql/yoga-server/docs/features/persisted-operations)
works as it does elsewhere, since it is a Yoga plugin in the route:

```ts
// file: src/persisted.ts
import { usePersistedOperations } from '@graphql-yoga/plugin-persisted-operations';
import type { Plugin } from 'graphql-yoga';

// Hash to document: from a file the build wrote, here a literal.
export const operations = new Map([
	['5f1bb2a0c2a0', '{ notes { text } }'],
]);

// `allowArbitraryOperations: false` refuses any document that was not
// registered, the point of it. Apollo's `extensions.persistedQuery.sha256Hash`
// names the operation.
export const persisted: Plugin = usePersistedOperations({
	allowArbitraryOperations: false,
	getPersistedOperation: (hash) => operations.get(hash) ?? null,
});
```

## Together

`maxTokens`, `maxNesting` and `parseCache` need no line here: their defaults apply. The
`bodyLimit()` below is the app's own and is kept; without it the `POST` takes
1 MiB.

```ts no-check
// file: src/production.ts
import { logger } from '@alxia/logger';
import { base } from './context';
import { csrf, jsonOnly } from './csrf';
import { depthLimit } from './depth';
import { introspectionOnlyInDev } from './introspection';
import { limitTo } from './limits';
import { createLoaders } from './loaders';
import { schema } from './schema';
import { graphql } from '@alxia/graphql';

export const production = base.fork()
	.use(logger())
	.use(limitTo(120)) // the probes above it are not counted
	.use(jsonOnly)
	.bodyLimit(100 * 1024) // a body past 100 KiB is refused (a 413), for the routes below
	.plugin((app) =>
		graphql(app, {
			schema,
			context: () => ({ loaders: createLoaders() }),
			logging: false,
			plugins: [depthLimit(8), introspectionOnlyInDev, csrf],
		}),
	);
```

The recipe's spec runs each point against this app and a small schema, in
process: the 429 for a viewer and for an address (a batch of three counts
once), a document too deep, introspection refused outside development and
answering in it, a masked `Error` beside a `GraphQLError` with its
extensions, the body limit, the CSRF header, the `415`, and a persisted
hash running while an arbitrary document is refused
([the recipe](https://github.com/softistx/alxia/blob/develop/docs/recipes/graphql-api.md#7-harden-it-for-production)).
