# Harden a GraphQL API for production

A GraphQL endpoint mounted as in [the endpoint guide](endpoint.md) works. What a GraphQL API exposed to the internet also
needs is not in a schema: one request can ask for a great deal, nothing says
who may ask how often, and the defaults that help a developer help an
attacker. Seven points, each a few lines, from the
[GraphQL API recipe](https://github.com/softistx/alxia/blob/develop/docs/recipes/graphql-api.md),
whose files they are (`src/context.ts` holds the base, which each app builds on with `base.fork()`). Add the packages the snippets use:

```sh
bun add @softistx/alxia-rate-limit
```

## Rate limit the endpoint

`@softistx/alxia-rate-limit` goes to `use` before the endpoint, and counts the
requests to it. Key it by the viewer, so one user's allowance is theirs
wherever they connect from, and by the client's address for an anonymous
request. Behind a proxy, the address is the proxy's unless the app reads the
header it appends to, with core's `forwardedIp`, which never believes the
entries the client wrote (the recipe's base reads the number of proxies from
`PROXY_HOPS`):

```ts
import { alxia, forwardedIp } from '@softistx/alxia';

const base = alxia({ ip: forwardedIp({ trusted: 1 }) }); // one proxy in front
```

```ts no-check
// file: src/limits.ts
import { rateLimit } from '@softistx/alxia-rate-limit';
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
import { fieldRateLimit, limitFromStore } from '@softistx/alxia-graphql';
import { MemoryStore } from '@softistx/alxia-rate-limit';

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
// An @softistx/alxia-rate-limit store (the memory store, or redisStore for many processes):
// one consume per unit of cost, stopped at the first refusal. A store that
// declares its own policy needs none here, and one that differs is an error.
const fromStore = limitFromStore(store, { limit: 5, windowMs: 60_000 });

// A @softistx/redis bound limit, which takes the cost itself. `handle` is the
// wired Redis handle of your app (see @softistx/alxia-redis), `signIn` a limit defined on it.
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

graxia refuses a document before it executes when it nests deeper than
`limits.depth` (12 by default), uses more than `limits.aliases` aliases (30),
`limits.directives` directives (50) or `limits.rootFields` root fields (20), or
costs more than `limits.cost.max` (5 000). All are on by default; size them
from your own clients' largest legitimate operation. Depth is one dimension:
aliases, list sizes and fragments multiply the work at a depth that is
allowed, so give every list argument a maximum in the schema.

```ts
// file: src/depth.ts
// A document past a limit is refused at validation, before a resolver runs:
// a 400 whose error carries `extensions.limit` and `extensions.fix`.
export const operationLimits = { depth: 8, aliases: 10, rootFields: 10 };
```

## Introspection and suggestions off in production

Introspection hands anyone the whole schema, the fields you meant to keep
quiet included, and "Did you mean…" hints leak field names from a typo. Both
are on for development, where GraphiQL needs them, and off when
`NODE_ENV=production`. Say so in the app, so it holds whatever the
environment says: `introspection: false` and `suggestions: false` on
`graphql()`.

This hides the schema from a client that asks, not from one that guesses
field names: it is not authorisation.

## Masked errors

graxia always masks errors: an `Error` a resolver throws reaches the client
as `Unexpected error.` with a correlation id (`extensions.reference`), and the
original goes to `onUnexpected` on the server. Leave it so. To tell the client
something, throw `exposedError(code, message)` from `@softistx/graxia`, or a
`GraphQLError` (shown as it is, so never put a secret in its message), with an
`extensions.code` the client can switch on. A status for the refusal is not
read from an `http.status` extension: graxia answers by its own rules (the
[layers of an auth error](https://github.com/softistx/alxia/blob/develop/docs/recipes/graphql-api.md#auth-errors-in-three-layers)).

```ts
// file: src/errors.ts
import { exposedError } from '@softistx/graxia';
import { GraphQLError } from 'graphql';

// What a client may read: a stable `code`, and a message meant for people.
export function invalid(message: string, field: string): GraphQLError {
	return new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT', field } });
}

export function notFound(what: string): Error {
	return exposedError('NOT_FOUND', `No ${what}`);
}
```

## Cap what a request costs

graxia parses a document before any resolver guard runs, and a parsed
document stays in a cache. Both are bounded by default, by the document's
**tokens**: the words, names and punctuation the parser reads. Measured on
graphql 16 and 17, a parsed token costs between 178 and 509 bytes of heap
whatever its shape (4 000 aliases, one-character fields, nested lists,
directives), where the cost per character swings from 58 to 254. So the
count of tokens is the weight, and 512 bytes per token the upper estimate: a
document of 15 000 tokens parses to 7.7 MB at most (15 000 × 512 B); a
measured heavy document of about 12 000 tokens weighs about 6 MB.

The parse cache counts entries and age, not bytes: it keeps up to
`caches.parse.max` documents (1 024) for `ttlMs` (one hour). A few thousand
distinct large documents can therefore hold a lot of memory; lower `max`, or
send variables so documents repeat.

`limits.tokens` does not count comments, yet a parsed document keeps all of
them alive: a 750 KB body of `#` lines holds about 19.6 MB, which the body
limit, not the token limit, bounds.

- **`limits.tokens`, 15 000 by default** (Apollo Router's own limit; the
  deprecated `maxTokens` still maps to it). The
  introspection query is 163 tokens and a large screen query with its
  fragments a few thousand, so a client written for a federated graph passes.
  A longer one is refused before it runs, as any document the parser cannot
  read is: `GRAPHQL_PARSE_FAILED`, `Syntax Error: Document contains more than
  15000 tokens. Parsing aborted.`, HTTP 400 under
  `application/graphql-response+json` and 200 under `application/json`,
  never logged. It applies to `POST`, `GET`, each operation of a batch and
  each operation over WebSocket. `limits: { tokens: false }` turns it off.
- **`limits.nesting`, 1 000 by default** (the deprecated `maxNesting`). graphql-js
  parses by recursion, so a document nested a few thousand levels deep
  (`{ a { a { …`, `[[[…`) overflows the stack while it is still well under
  the token limit. graxia scans the source for the nesting of `{`, `(` and `[`
  first, linearly and ignoring strings, block strings and comments, and
  refuses a deeper document as `GRAPHQL_PARSE_FAILED`, `Syntax Error:
  Document is nested more than 1000 levels deep. Parsing aborted.`, with the
  same status and no log as the token limit. A document that overflows the
  stack anyway (nesting `false`, or a limit raised too far) is refused as
  `Syntax Error: Document is nested too deeply to parse.` A real query nests a
  dozen levels. It counts `{`, `(` and `[` together, arguments and lists
  included, so it is not a selection-depth rule; use `limits.depth` for that
  ([Limit depth and complexity](#limit-depth-and-complexity)).
- **`caches.parse`**, a least-recently-used cache per endpoint: `max`
  documents (1 024) and `ttlMs` (one hour). `caches: false` keeps nothing.
  A bad value of these options is not rejected where `graphql()` is declared
  (only `bodyLimit` is); check them in review.

```ts
graphql(app, {
	schema,
	limits: { tokens: 20_000 },
	caches: { parse: { max: 256 } },
});
```

### The body

graxia reads the body of a `POST` as a stream and counts it, so a megabyte of
JSON never costs more than the limit. The limit is graxia's `limits.bodyBytes`:

- **`bodyLimit`, 1 MiB by default.** Give the option to `graphql()`, or
  declare core's `bodyLimit(bytes)` before it: that limit is the one graxia
  enforces, and the option wins over it. A query is a few kilobytes, so for an
  API that takes no uploads, 100 KiB is generous. A mutation that takes a file
  by `multipart` needs a larger limit, in the option. A plugin app mounted
  under a prefix keeps the limit of its own scope; the outer app's
  `bodyLimit()` does not reach it.
- **The 413.** A body past the limit, with a `Content-Length` or without one
  (a chunked body), is `413` with `extensions.code: 'BODY_TOO_LARGE'`, in
  graxia's JSON format whatever the app's `errors` option says, and with the
  headers the plugins set. Match the code, never the message.
- **Other refusals.** A `Content-Type` that is not JSON is `415
  UNSUPPORTED_MEDIA_TYPE` (a form or `application/graphql` body too, whatever
  its size), a body that is not JSON is `400 BODY_NOT_JSON`, one that cannot be
  read is `400 BODY_UNREADABLE`, and the parser's own error is never sent. The
  whole list is graxia's [refusal codes](https://github.com/softistx/graxia/blob/develop/packages/core/docs/guide/http.md#refusal-codes);
  the type of a code is `GraxiaErrorCode`, re-exported by `@softistx/alxia-graphql`.
  Under `Accept: application/json` (the default) a 400 refusal is a `200`; `413`, `415`, `404`, `405` and `406` never change.
- **No double counting.** Core's own counter never runs on the endpoint's
  `POST` (it would turn a chunked body past the limit into an unreadable
  `400`), so the middlewares declared after `bodyLimit()` run for an oversized
  body before graxia refuses it: declare the costly ones (a session lookup, a
  database call) after the cheap guards, or let a gateway cap the size.

```ts
graphql(app, {
	schema,
	limits: { tokens: 20_000 },
	caches: { parse: { max: 512 } },
	bodyLimit: 100 * 1024,
});
```

## CSRF for a cookie-authenticated API

A bearer token in a header cannot be sent by another site's form. A
**cookie** can: a page on another origin may make the browser `POST` the
cookie to `/graphql`. `SameSite=Lax` on the cookie is the first line (a
cross-site `POST` does not carry it); two more close the rest.

- Graxia's CSRF prevention (on by default, below) refuses a request without a
  custom header: a browser cannot add one to a request across origins without
  a CORS preflight, which `@softistx/alxia-cors` answers only for the origins you named.
- Require `application/json` on a `POST`, which an HTML form cannot send. A
  form-encoded `POST` and a `GET` query are the two a form or a link can make,
  so this is a middleware before the endpoint.

```ts
// file: src/csrf.ts
import { defineMiddleware, HttpError } from '@softistx/alxia';

// A POST that is not JSON is refused with a 415 before graxia reads it.
export const jsonOnly = defineMiddleware(async ({ request }, next) => {
	if (request.method === 'POST' && !request.headers.get('content-type')?.startsWith('application/json')) {
		throw new HttpError(415, { error: 'unsupported_media_type' });
	}
	return next();
});
```

`@softistx/alxia-graphql` runs on graxia, whose `csrf` option is on by default: a
`GET`, or a `POST` that is not JSON, needs one of the headers
`x-graphql-csrf`, `graphql-require-preflight`, `apollo-require-preflight` or
`x-apollo-operation-name`, and a WebSocket upgrade from another origin is
refused. Answer 403 `CSRF_HEADER_REQUIRED` otherwise. Tune it with
`csrf: { sameOrigin: true }` adds an origin check for a cookie session (off by default), and `csrf: false` turns it all off. Use it beside `SameSite` on
the cookie.

## Persisted operations, briefly

A client that sends only the hash of an operation it registered at build
time cannot send any other: the strongest limit on what it can ask. Graxia's
`trustedDocuments` takes the manifest, and its `strict` mode refuses any
document that was not registered:

```ts no-check
// file: src/persisted.ts
import { alxia } from '@softistx/alxia';
import { graphql } from '@softistx/alxia-graphql';

// Hash to document: from a file the build wrote, here a literal.
const manifest = { '5f1bb2a0c2a0': '{ notes { text } }' };

graphql(alxia(), { schema, trustedDocuments: { manifest, mode: 'strict' } });
```

## Together

`limits` and `caches` need no line here: their defaults apply. The
`bodyLimit()` below is the app's own and is kept; without it the `POST` takes
1 MiB.

```ts no-check
// file: src/production.ts
import { logger } from '@softistx/alxia-logger';
import { base } from './context';
import { jsonOnly } from './csrf';
import { operationLimits } from './depth';
import { limitTo } from './limits';
import { createLoaders } from './loaders';
import { schema } from './schema';
import { graphql } from '@softistx/alxia-graphql';

export const production = base.fork()
	.use(logger())
	.use(limitTo(120)) // the probes above it are not counted
	.use(jsonOnly)
	.bodyLimit(100 * 1024) // a body past 100 KiB is refused (a 413), for the routes below
	.plugin((app) =>
		graphql(app, {
			schema,
			context: () => ({ loaders: createLoaders() }),
			limits: operationLimits,
			introspection: false,
			suggestions: false,
		}),
	);
```

The recipe's spec runs each point against this app and a small schema, in
process: the 429 for a viewer and for an address (a batch of three counts
once), a document too deep, introspection refused, a masked `Error` beside a `GraphQLError` with its
extensions, the body limit, the CSRF header, the `415`, and a persisted
hash running while an arbitrary document is refused
([the recipe](https://github.com/softistx/alxia/blob/develop/docs/recipes/graphql-api.md#7-harden-it-for-production)).
