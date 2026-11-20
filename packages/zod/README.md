# @softistx/alxia-zod

> Moved from `@alxia/zod`: see the [migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md).

[Zod 4](https://zod.dev) for [alxia](https://www.npmjs.com/package/@softistx/alxia).
`@softistx/alxia` validates with any Standard Schema and imports no validator;
this package adds what only Zod can: coercions of the text a request
carries, typed by what a client means to send, and a Zod schema as JSON
Schema, as it crosses the wire.

```sh
bun add @softistx/alxia-zod zod
bun add -d typescript
```

`zod` is a peer: your app's own copy is the one used.

## Coercions: `zq`

Path parameters, the query string, headers and cookies arrive as text.
`z.coerce.number()` reads them, but its input is `unknown`. `zq` reads the
same text, and its input is the value a client means to send:

```ts
import { validate } from '@softistx/alxia';
import { zq } from '@softistx/alxia-zod';
import { z } from 'zod';

app.get('/search/:page', validate({
	params: z.object({ page: zq.int() }),
	query: z.object({
		tags: zq.array(z.string()).optional(),  // ?tags=a and ?tags=a&tags=b
		exact: zq.boolean().optional(),         // true/false/1/0
		since: zq.date().optional(),            // ISO 8601
		filter: zq.json(Filter).optional(),     // ?filter={"min":3}
	}),
}), ...);

await app.request(`/search/2?exact=true&since=${new Date().toISOString()}`);
```

| | the server reads | the client sends |
| --- | --- | --- |
| `zq.number()` | `number` | `number \| string` |
| `zq.int()` | an integer | `number \| string` |
| `zq.boolean()` | `boolean` | `boolean \| 'true' \| 'false' \| '1' \| '0'` |
| `zq.date()` | `Date` | `Date \| string` |
| `zq.array(item)` | `Item[]`, from one value or many | `Item \| Item[]` |
| `zq.json(schema)` | the schema's output | the schema's input, sent as JSON; an array as its JSON text, `JSON.stringify(ids)` |

## API

| export | |
| --- | --- |
| `zq` | `number`, `int`, `boolean`, `date`, `array`, `json` |

## Documentation

- [Guide](https://github.com/softistx/alxia/tree/develop/packages/zod/docs): what each coercion accepts, refuses and lets a client send.
- [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/zod/docs/troubleshooting.md): a validation message or a `tsc` error, and what to do about it.
- [Roadmap](https://github.com/softistx/alxia/blob/develop/packages/zod/docs/roadmap.md): what is coming, and what is not planned.
