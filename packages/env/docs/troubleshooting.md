# Troubleshooting

Each entry is headed by the text you see: the error thrown at startup, a
line of an `EnvError`, an error from `tsc`, or — for a trap that prints
nothing — the symptom. The lines of an `EnvError` quoted here are Zod's
wording; Valibot and ArkType say the same thing in other words.

**At startup**

- [`EnvError: The environment is invalid:`](#enverror-the-environment-is-invalid)
- [`PORT: Invalid input: expected number, received string`](#port-invalid-input-expected-number-received-string)
- [`PORT: Invalid input: expected number, received NaN`](#port-invalid-input-expected-number-received-nan)
- [`DATABASE_URL: Invalid input: expected string, received undefined`](#database_url-invalid-input-expected-string-received-undefined)
- [`DEBUG: Invalid option: expected one of "true"|"1"|"yes"|"on"|"y"|"enabled"|"false"|"0"|"no"|"off"|"n"|"disabled"`](#debug-invalid-option-expected-one-of-true1yesonyenabledfalse0nooffndisabled)
- [`API_KEY: API_KEY_FILE is readable by group or others`](#api_key-api_key_file-is-readable-by-group-or-others)
- [`API_KEY: API_KEY_FILE cannot be read`](#api_key-api_key_file-cannot-be-read)
- [`API_KEY: API_KEY_FILE holds no single value`](#api_key-api_key_file-holds-no-single-value)
- [`API_KEY: API_KEY and API_KEY_FILE are both set`](#api_key-api_key-and-api_key_file-are-both-set)
- [`API_KEY: API_KEY must come from API_KEY_FILE`](#api_key-api_key-must-come-from-api_key_file)
- [`API_KEY_FILE: Invalid input: expected string, received undefined`](#api_key_file-invalid-input-expected-string-received-undefined)
- [`(root): Unrecognized keys: "…", "HOME", "PATH", …`](#root-unrecognized-keys--home-path-)
- [`TypeError: parseEnv(): the schema must validate synchronously`](#typeerror-parseenv-the-schema-must-validate-synchronously)
- [`TypeError: defineEnv(): the schema of A must validate synchronously`](#typeerror-defineenv-the-schema-of-a-must-validate-synchronously)
- [`TypeError: envExample(): not an env made by defineEnv()`](#typeerror-envexample-not-an-env-made-by-defineenv)
- [`alxia-env: src/env.ts ran no defineEnv() call`](#alxia-env-srcenvts-ran-no-defineenv-call)
- [`alxia-env: src/env.ts failed: Cannot find module …`](#alxia-env-srcenvts-failed-cannot-find-module-)
- [`usage: alxia-env example [module]`](#usage-alxia-env-example-module)
- [`ReferenceError: Bun is not defined`](#referenceerror-bun-is-not-defined)

**At runtime**

- [`API_KEY` is printed in a log](#api_key-is-printed-in-a-log)
- [`DEBUG=false` is read as `true`](#debugfalse-is-read-as-true)
- [`PORT=` is read as `0`, not as the default](#port-is-read-as-0-not-as-the-default)

**Types**

- [`Type '"NOPE"' is not assignable to type '"DATABASE_URL" | "API_KEY"'.`](#type-nope-is-not-assignable-to-type-database_url--api_key)
- [`Property 'env' does not exist on type 'BaseContext'.`](#property-env-does-not-exist-on-type-basecontext)
- [`Object literal may only specify known properties, and 'PORT' does not exist in type 'StandardSchema<unknown>'.`](#object-literal-may-only-specify-known-properties-and-port-does-not-exist-in-type-standardschemaunknown)
- [`Argument of type '…' is not assignable to parameter of type 'StandardSchema<unknown>'.`](#argument-of-type--is-not-assignable-to-parameter-of-type-standardschemaunknown)
- [`Type 'number' is not assignable to type 'string'.`](#type-number-is-not-assignable-to-type-string)
- [`Property 'HOME' does not exist on type 'Readonly<{ PORT: number; }>'.`](#property-home-does-not-exist-on-type-readonly-port-number-)
- [`Cannot assign to 'PORT' because it is a read-only property.`](#cannot-assign-to-port-because-it-is-a-read-only-property)

## At startup

### `EnvError: The environment is invalid:`

**When:** the module that calls `defineEnv` or `parseEnv` is imported, and the schema
refuses at least one variable. The process stops before it listens.

**Why:** that is the package's job: every refused variable is listed below
the first line, one per line, as `<variable>: <the validator's message>`,
so one deploy shows everything that is missing. With `defineEnv`, a line ends
with `; expected string (url)` when the schema tells its type. A secret's
value is never in a line. The entries below cover the lines you will see most.

**Fix:** set or correct each variable listed. To print the list without the
stack, catch the error and exit:

```ts
import { EnvError, parseEnv } from '@softistx/alxia-env';
import { z } from 'zod';

const Env = z.object({ DATABASE_URL: z.url() });

function loadEnv() {
	try {
		return parseEnv(Env);
	} catch (error) {
		if (error instanceof EnvError) {
			console.error(error.message);
			process.exit(1);
		}
		throw error;
	}
}

export const env = loadEnv();
```

### `PORT: Invalid input: expected number, received string`

**When:** the variable is set, and the schema expects a number (or a
boolean, a date) without converting it.

**Why:** every environment variable is a string. `z.number()` refuses
`'8080'`.

**Fix:** coerce it:

```ts
PORT: z.coerce.number().int().default(3000),
```

### `PORT: Invalid input: expected number, received NaN`

**When:** a variable declared with `z.coerce.number()` is not a number —
`PORT=8o80` — or is not set at all and has no default.

**Why:** coercion runs first: `Number('8o80')` and `Number(undefined)` are
both `NaN`, which the number check refuses. So with coercion, a missing
variable reads `received NaN`, not `received undefined`.

**Fix:** correct the value, or give the variable a default, which applies
before coercion when the variable is unset:

```ts
PORT: z.coerce.number().int().default(3000),
```

### `DATABASE_URL: Invalid input: expected string, received undefined`

**When:** the variable is not set: not exported in the shell, not in a
`.env` file Bun loaded, or a typo in its name.

**Why:** the schema requires it and has no default. Bun loads `.env` files
from the directory the process starts in, so a server started from another
directory does not see them.

**Fix:** set it, or give the schema a default or make it optional:

```ts
DATABASE_URL: z.url().default('postgres://localhost/app'),
SENTRY_DSN: z.url().optional(),
```

### `API_KEY: API_KEY_FILE is readable by group or others`

**When:** `fromFile` lists `API_KEY` and the file `API_KEY_FILE` points to has
group or other permission bits (`mode & 0o077`).

**Why:** a secret other users can read is not private. Compose mounts a secret
with mode `0444` by default.

**Fix:** `chmod 600` the file, or in Compose give the secret `mode: 0400`
(see [Secrets from files](define-env.md#secrets-from-files-fromfile)).

### `API_KEY: API_KEY_FILE cannot be read`

**When:** the path in `API_KEY_FILE` does not exist or the process may not read it.

**Fix:** check the path (a Compose secret is under `/run/secrets/`), that the
service lists the secret, and that the process user owns or may read it.

### `API_KEY: API_KEY_FILE holds no single value`

**When:** the file is empty, or its content has whitespace inside it.

**Why:** the value is the file's content with the whitespace around it
trimmed, and a secret is one token.

**Fix:** write the value alone in the file. Its final newline is fine. A multi-line secret (a PEM key) is refused too: pass it through the variable itself.

### `API_KEY: API_KEY and API_KEY_FILE are both set`

**When:** the environment holds the variable and its `_FILE` twin.

**Why:** two sources for one value is ambiguous, so neither wins.

**Fix:** unset one, often a leftover `API_KEY=` in an `env_file`.

### `API_KEY: API_KEY must come from API_KEY_FILE`

**When:** `fileOnly` lists `API_KEY` and the environment sets `API_KEY` itself.

**Why:** a plain variable shows in `docker inspect` and process listings, so
`fileOnly` accepts the value from `API_KEY_FILE` only. The check holds even when
`API_KEY_FILE` is set too.

**Fix:** unset `API_KEY` (often an `environment:` or `env_file` entry) and give
`API_KEY_FILE=/run/secrets/api_key`.

### `API_KEY_FILE: Invalid input: expected string, received undefined`

**When:** `fileOnly` lists a required `API_KEY` and `API_KEY_FILE` is unset or empty.

**Why:** the value can come from the file only, and no file was named. The issue
carries the `_FILE` name, and the message is the schema's own.

**Fix:** set `API_KEY_FILE` to the secret's path, or make the schema optional if
the variable may be absent.

### `(root): Unrecognized keys: "…", "HOME", "PATH", …`

Also as `(root): Unrecognized key: "HOME"`, when a single key is extra — in
a test that passes its own `source`, for instance.

**When:** the schema is a strict object — `z.strictObject(...)` or
`.strict()`.

**Why:** `parseEnv` hands the schema the whole environment: `HOME`,
`PATH`, and every other variable of the process. A strict object refuses
the keys it does not declare, in one issue that lists them all. `(root)`
is printed for an issue with no variable to name.

**Fix:** use a plain object, which drops the keys it does not declare:

```ts
parseEnv(z.object({ PORT: z.coerce.number().default(3000) }));
```

### `DEBUG: Invalid option: expected one of "true"|"1"|"yes"|"on"|"y"|"enabled"|"false"|"0"|"no"|"off"|"n"|"disabled"`

**When:** a variable declared with `z.stringbool()` holds anything else:
`DEBUG=maybe`, or `DEBUG=` (empty).

**Why:** `z.stringbool()` reads only the words in the message, in any case
(`TRUE`, `Yes`, `Disabled`), and refuses the rest rather than guess. An
empty variable is `''`, not unset, so its default does not apply.

**Fix:** set one of those words, or unset the variable to get the default:

```ts
DEBUG: z.stringbool().default(false),
```

### `TypeError: parseEnv(): the schema must validate synchronously`

**When:** the schema has an asynchronous refinement or transform —
`.refine(async () => ...)` — anywhere in it.

**Why:** the environment is read once, when the module is imported, before
anything awaits; `parseEnv` returns the variables, not a promise of them.

**Fix:** keep the schema synchronous, and do the asynchronous check — a
database ping, a remote lookup — after `parseEnv`, where the app starts:

```ts
export const env = parseEnv(z.object({ DATABASE_URL: z.url() }));

await checkDatabase(env.DATABASE_URL);
```

### `TypeError: defineEnv(): the schema of A must validate synchronously`

**When:** the schema of the variable `A` has an asynchronous refinement or
transform.

**Why:** the environment is read once, when the module is imported, before
anything awaits.

**Fix:** keep it synchronous, and check what needs a round trip after
`defineEnv`, where the app starts.

### `TypeError: envExample(): not an env made by defineEnv()`

**When:** `envExample` is given `parseEnv`'s result, a copy (`{ ...env }`) or
any other object.

**Why:** the schema is kept beside the `env` `defineEnv` returned, not on a copy of it.

**Fix:** pass `env` itself:

```ts
envExample(env);
```

### `alxia-env: src/env.ts ran no defineEnv() call`

**When:** `bunx alxia-env example` imports a module that never calls `defineEnv`,
for instance one that re-exports an `env` built elsewhere, or the file is not the one
that declares the shape.

**Why:** the bin collects the `defineEnv` calls the module makes while it loads.

**Fix:** name the module that calls `defineEnv`:

```sh
bunx alxia-env example src/config/env.ts
```

### `alxia-env: src/env.ts failed: Cannot find module …`

**When:** the module the bin imports throws, or does not exist: `alxia-env:
<file> failed:` is followed by the error.

**Why:** the bin imports the module to read its schema. A variable that is
not set is not the cause: `defineEnv` refuses nothing in the bin, but an
import that does not resolve, or other code in the module, does throw.

**Fix:** correct the path or the error shown, or pass the module that
declares the shape.

### `usage: alxia-env example [module]`

**When:** the bin is run with anything but `example [module]`, or with `--help`.

**Why:** `example` is its only command and takes one module.

**Fix:** `bunx alxia-env example [module] > .env.example`.

### `ReferenceError: Bun is not defined`

**When:** `parseEnv(schema)` or `defineEnv(shape)` runs under a runtime other
than Bun, with no `source`.

**Why:** the default `source` is `Bun.env`.

**Fix:** pass the environment yourself:

```ts
export const env = parseEnv(Env, process.env);
export const config = defineEnv(shape, { source: process.env });
```

## At runtime

### `API_KEY` is printed in a log

**When:** a secret appears in a log line although it is in `secret`. Nothing is thrown.

**Why:** the redaction is on `env` itself (`toJSON`, `inspect`, `toString`). A
copy, `{ ...env }`, `Object.entries(env)` or `structuredClone(env)`, or the value
read out, `env.API_KEY`, is plain data. The name must also be spelled in `secret`:
a variable not listed is printed.

**Fix:** log `env`, not a copy, and list the variable:

```ts
const env = defineEnv(shape, { secret: ['API_KEY'] });
console.log(env); // API_KEY: '***'
```

### `DEBUG=false` is read as `true`

**When:** a boolean declared with `z.coerce.boolean()`. Nothing is thrown.

**Why:** `z.coerce.boolean()` is `Boolean(value)`, and every non-empty
string is `true`, `'false'` and `'0'` included.

**Fix:** use `z.stringbool()`, which reads `true`/`false`, `1`/`0`,
`yes`/`no`, `on`/`off`, `y`/`n` and `enabled`/`disabled`, in any case, and
refuses anything else:

```ts
DEBUG: z.stringbool().default(false),
```

### `PORT=` is read as `0`, not as the default

**When:** the variable is set but empty — `PORT=` in a `.env` file, or
`PORT= bun start`. Nothing is thrown.

**Why:** an empty variable is `''`, not `undefined`. A default applies
only to `undefined`, and `z.coerce.number()` turns `''` into `0`. A string
schema accepts `''` the same way.

**Fix:** drop the empty variables from the source, so they read as unset:

```ts
const set = Object.fromEntries(
	Object.entries(Bun.env).filter(([, value]) => value !== ''),
);

export const env = parseEnv(Env, set);
```

## Types

### `Type '"NOPE"' is not assignable to type '"DATABASE_URL" | "API_KEY"'.`

**When:** `secret` names a variable the shape does not declare. The names in the message
are the shape's.

**Why:** `secret` is typed by the shape, so a typo is caught here and a secret is not left unlisted.

**Fix:** spell it as the shape does:

```ts
defineEnv({ API_KEY: z.string() }, { secret: ['API_KEY'] });
```

### `Property 'env' does not exist on type 'BaseContext'.`

**When:** a shared middleware reads `env`, and it is a `defineMiddleware(fn)`, or a
`defineAppMiddleware(fn)` while the registered `base` is itself built with a
`defineAppMiddleware(fn)`.

**Why:** `defineMiddleware(fn)` reads the base context alone; `defineAppMiddleware(fn)`
reads the registered context. One that `base` is built with would read `base`'s own
type, so the registration resolves to nothing, and every middleware reads `BaseContext`
alone.

**Fix:** read `env` with `defineAppMiddleware(fn)`, given after `base`; a middleware
`base` is built with stays a `defineMiddleware(fn)`:

```ts
import { alxia, defineMiddleware } from '@softistx/alxia';

const requestId = defineMiddleware((ctx, next) =>
	next({ requestId: ctx.request.headers.get('x-request-id') ?? 'none' }),
);

export const base = alxia().decorate({ env }).use(requestId);
```

### `Object literal may only specify known properties, and 'PORT' does not exist in type 'StandardSchema<unknown>'.`

**When:** `parseEnv({ PORT: z.coerce.number() })`.

**Why:** `parseEnv` takes a schema, not the shape of one.

**Fix:** wrap the shape:

```ts
parseEnv(z.object({ PORT: z.coerce.number() }));
```

### `Argument of type '…' is not assignable to parameter of type 'StandardSchema<unknown>'.`

**When:** the first argument has no `~standard` property: a parse function
such as `Env.parse`, a validator that does not implement Standard Schema,
or a version of one from before it did (Zod before 3.24).

**Why:** `parseEnv` reads the schema through `~standard` alone.

**Fix:** pass the schema itself, from a validator that implements
[Standard Schema](https://standardschema.dev):

```ts
parseEnv(Env);
```

### `Type 'number' is not assignable to type 'string'.`

**When:** a test passes a `source` with a number or a boolean:
`parseEnv(Env, { PORT: 8080 })`.

**Why:** `source` is what the environment holds,
`Record<string, string | undefined>`: strings only, as the schema will see
them in production.

**Fix:** write the values as strings:

```ts
parseEnv(Env, { PORT: '8080' });
```

### `Property 'HOME' does not exist on type 'Readonly<{ PORT: number; }>'.`

**When:** code reads a variable the schema does not declare.

**Why:** the result's type is `Readonly` of the schema's output, and only
what it declares is there. With Zod's `z.object` or Valibot's `v.object`, the
variable is not there at runtime either.

**Fix:** declare it:

```ts
const env = parseEnv(
	z.object({ PORT: z.coerce.number().default(3000), HOME: z.string() }),
);
```

### `Cannot assign to 'PORT' because it is a read-only property.`

**When:** code assigns to a property of the parsed environment:
`env.PORT = 4000`. This is TS2540.

**Why:** the result is frozen with `Object.freeze`, and its type is
`Readonly` of the schema's output, so the assignment would throw
`TypeError: Attempted to assign to readonly property.` at runtime. Both
are shallow: an array or object a transform builds stays mutable.

**Fix:** parse a second environment instead of changing the first. In a
test, pass the variables as `source`:

```ts
const env = parseEnv(Env, { ...Bun.env, PORT: '4000' });
```
