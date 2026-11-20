# `defineEnv`

This page covers `defineEnv`: the environment checked once, each variable by
its own schema, with secrets redacted and a `.env.example` generated from the
same schema. It starts with the app's context, then `@softistx/alxia-graphql`, `.env`
and Docker, secrets and the example file. [The guide](guide.md) covers
`parseEnv`, which checks one object schema, and how each validator turns
strings into values; every schema in it works here as a variable's schema.

```ts
// src/env.ts
import { defineEnv } from '@softistx/alxia-env';
import { z } from 'zod';

export const env = defineEnv(
	{
		DATABASE_URL: z.url(),
		PORT: z.coerce.number().default(3000),
		API_KEY: z.string().min(1).describe('Key of the billing provider'),
		SENTRY_DSN: z.url().optional(),
	},
	{ secret: ['API_KEY', 'DATABASE_URL'] },
);
```

```ts
function defineEnv<Shape extends Record<string, StandardSchema<unknown>>>(
	shape: Shape,
	options?: {
		secret?: (keyof Shape & string)[]; // printed as '***', kept out of errors
		source?: Record<string, string | undefined>; // Bun.env by default
		fromFile?: (keyof Shape & string)[]; // read from <NAME>_FILE when it is set
		fileOnly?: (keyof Shape & string)[]; // read from <NAME>_FILE only
	},
): Env<Shape>;
```

| Schema | Key in `env` |
| --- | --- |
| `z.coerce.number().default(3000)` | `PORT: number`, required: the default fills it |
| `z.url().optional()` | `SENTRY_DSN?: string \| undefined`, and absent from `env` when unset |
| `z.url()` | `DATABASE_URL: string`; unset, `defineEnv` throws |

`defineEnv` reads `source[name]` for each name in the shape and gives it to
that name's schema alone, so a variable the shape does not declare is not in
`env`, with any validator. It runs once, when the module is imported. Any
[Standard Schema](https://standardschema.dev) works, a different one per
variable if you like: Zod, Valibot, ArkType.

## The app's context: `decorate({ env })`

Decorate the base once, register it, and every route and plugin reads
`ctx.env`, typed:

```ts
// src/context.ts
import { alxia } from '@softistx/alxia';
import { env } from './env';

export const base = alxia().decorate({ env });

declare module '@softistx/alxia' {
	interface Register {
		context: typeof base;
	}
}
```

```ts
// src/routes/health.ts: no import of the app, nor of the env
import { defineRoutes } from '@softistx/alxia';

export const health = defineRoutes().get('/health', ({ env, reply }) =>
	reply(200, { port: env.PORT }),
);
```

`defineRoutes()` reads the registered context, so `env.PORT` is a `number`
and `env.SENTRY_DSN` a `string | undefined`, and a variable the shape does not
declare is a compile error. A `defineAppMiddleware(fn)` reads it the same
way, and is refused on a route whose app does not give `env`:

```ts
import { defineAppMiddleware } from '@softistx/alxia';

export const withPort = defineAppMiddleware(({ env }, next) =>
	next({ port: env.PORT }),
);
```

Outside a request, a module imports `env` itself.

## With `@softistx/alxia-graphql`

A resolver's context holds every `decorate` of the app, so `env` is there
with its types:

```ts
import { alxia } from '@softistx/alxia';
import { type GraphQLContext, graphql } from '@softistx/alxia-graphql';
import { createSchema } from '@softistx/graxia';
import { env } from './env';

const base = alxia().decorate({ env });

const schema = createSchema<GraphQLContext<typeof base>>()({
	typeDefs: /* GraphQL */ `type Query { port: Int! }`,
	resolvers: { Query: { port: (_, __, { env }) => env.PORT } }, // number
});

export const app = base.plugin((app) => graphql(app, { schema }));
```

The secrets are redacted in the context as everywhere else, so a resolver
that logs its context does not log them.

## Secrets

Name a variable in `secret` and it is `'***'` wherever `env` is printed:

```ts
console.log(env); // { DATABASE_URL: '***', PORT: 3000, API_KEY: '***', ... }
JSON.stringify(env); // '{"DATABASE_URL":"***","PORT":3000,"API_KEY":"***"}'
String(env); // the same as console.log
env.API_KEY; // 'sk-live-...': the value, to use
```

`toJSON`, `inspect` and `toString` are on the object and are not enumerable,
so a logger that serialises `env` or `ctx` through `JSON.stringify` or
`console.log` prints the redacted copy. A copy you make, `{ ...env }` or
`Object.entries(env)`, holds the real values: do not log one.

The error never prints a secret either. A validator may quote the value it
refused, or part of it (`Invalid URL: Received "…"`), so a secret that is set
keeps its name and its expected type in the error and loses the validator's
message: `API_KEY: Invalid value (hidden: it is a secret); expected string`.
A secret that is not set says what the validator says, `received undefined`,
and a variable that is not a secret keeps the validator's message whole.

## `.env`, Docker and the platform

`Bun.env` is the environment of the process plus the `.env` files Bun loads
from the directory it starts in (`.env`, `.env.local`, `.env.<NODE_ENV>`); a
variable of the process wins over a file. So `bun --env-file=.env.staging
src/server.ts` and a plain `.env` both work with no code.

An image holds the bundle alone: it has no `.env`, and should not (keep it in
`.dockerignore`). Hand the variables to the container, where `defineEnv`
reads them at startup and a missing one stops it with the full list:

```sh
docker run --env-file .env.production -p 3000:3000 my-api
docker run -e DATABASE_URL -e API_KEY my-api   # forwards the shell's values
```

A container that exits at once with an `EnvError` is that list in
`docker logs`. In Compose, `env_file:` and `environment:` do the same.

## Secrets from files: `fromFile`

Docker and Compose hand a secret to a container as a file, under
`/run/secrets/`, and point to it with `<NAME>_FILE`. List the variables that
may arrive that way in `fromFile`:

```ts
export const env = defineEnv(
	{ DATABASE_URL: z.url(), API_KEY: z.string().min(1) },
	{ secret: ['API_KEY'], fromFile: ['API_KEY'] },
);
```

```yaml
services:
  api:
    environment:
      API_KEY_FILE: /run/secrets/api_key
    secrets:
      - source: api_key
        mode: 0400
```

When `API_KEY_FILE` is set (and not empty), `defineEnv` reads that file
instead of `API_KEY`, then checks the value with the variable's own schema.
The read refuses, naming the variable and never the value or the path:

- a file readable by group or others (`mode & 0o077`): Compose gives a secret
  mode `0444` unless you set `mode:` as above;
- a missing or unreadable file;
- an empty file, or a value with whitespace inside; whitespace around it
  (the final newline) is trimmed;
- `API_KEY` and `API_KEY_FILE` both set.

A multi-line secret (a PEM key, say) is refused, since the value may hold no
whitespace inside; pass it through the variable itself. The generated
`.env.example` lists `API_KEY` only, never its `_FILE` twin, a `fileOnly`
variable included: set its `_FILE` twin in the deployment.

### Only from the file: `fileOnly`

A plain variable shows in `docker inspect` and in process listings. To take a
credential from its file and nowhere else, list it in `fileOnly` (it needs no
`fromFile` entry):

```ts
export const env = defineEnv(
	{ API_KEY: z.string().min(1) },
	{ secret: ['API_KEY'], fileOnly: ['API_KEY'] },
);
```

`API_KEY` set at all is then an error naming it (`API_KEY must come from
API_KEY_FILE`), whether or not `API_KEY_FILE` is set, and a required variable
whose `API_KEY_FILE` is unset is reported under the `API_KEY_FILE` name. A
variable whose schema lets `undefined` through (`.optional()`) may have no file.
Every other check of `fromFile` (mode, content) still applies.

A variable not listed in `fromFile` or `fileOnly` ignores its `_FILE` twin. `fromFile` does
not make a variable a `secret`: list it there too to keep it out of logs.

## `.env.example`

`envExample(env)` writes the file from the schema: each name, the
expected type, whether it is required, its default, and the description when
the schema carries one (Zod's `.describe()`, ArkType's `.describe()`,
Valibot's `v.description()`). A validator none of those fits, or one that
gives no description, is read through its Standard JSON Schema form
(`~standard.jsonSchema.input`), when it has one, for the type and the
description; if that is missing or throws, the variable is not described. A
secret's default is never written, and a variable without a default is empty,
or commented out when it is optional.

```sh
bunx alxia-env example > .env.example          # src/env.ts
bunx alxia-env example apps/api/src/env.ts     # another module
```

```
# string (url), required, secret
DATABASE_URL=

# number, optional, default 3000
PORT=3000

# Key of the billing provider
# string, required, secret
API_KEY=

# string (url), optional
# SENTRY_DSN=
```

A validator that exposes `~standard.jsonSchema` is described without any
reader of its own:

```ts
const url = {
	'~standard': {
		version: 1,
		vendor: 'my-lib',
		validate: (value: unknown) =>
			typeof value === 'string'
				? { value }
				: { issues: [{ message: 'Expected a string' }] },
		jsonSchema: {
			input: () => ({ type: 'string', format: 'uri', description: 'Public base URL' }),
			output: () => ({ type: 'string', format: 'uri' }),
		},
	},
};
const env = defineEnv({ PUBLIC_URL: url });
```

```
# Public base URL
# string (uri), required
PUBLIC_URL=
```

The bin imports the module only for its schema: nothing has to be set, and it
refuses nothing. To keep the file from drifting, compare it in a test:

```ts
import { expect, test } from 'bun:test';
import { envExample } from '@softistx/alxia-env';
import { env } from './env';

test('.env.example is the schema', async () => {
	expect(envExample(env)).toBe(await Bun.file('.env.example').text());
});
```

The expected type is read from Zod, Valibot and ArkType's own definitions, as
well as they allow, else from the schema's Standard JSON Schema form (an
`enum`, a `type`, a `format`, an `anyOf` of typed members). A schema none of
those reads gets no type on its line, and no `expected …` in an error.

## Testing

```ts
const env = defineEnv(shape, { source: { DATABASE_URL: 'postgres://x', API_KEY: 'k' } });
```

`source` replaces `Bun.env`: the test sets what it checks, and a missing
variable is an `EnvError` it can assert on, by `error.issues`:
`{ path: 'API_KEY', message: '…', expected: 'string' }`.
Export the shape from the module beside `env` to build another one per case.

When something goes wrong, the message is a heading in
[Troubleshooting](troubleshooting.md).
