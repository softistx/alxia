# Guide

This page covers `createI18n()`: the catalogues and the fallback, the
`@softistx/alxia-language` options it passes through, what the routes behind it
read, how messages are formatted and keys typed, where its own `t()` knows
the request's language and where it does not, and how `@softistx/i18n`'s
`translate` follows it.

```ts
import { alxia } from '@softistx/alxia';
import { createI18n } from '@softistx/alxia-i18n';

const en = { home: { title: 'Welcome', greeting: 'Hello {name}' } };
const fr = { home: { title: 'Bienvenue', greeting: 'Bonjour {name}' } };

const i18n = createI18n({ resources: { en, fr }, fallback: 'en' });

const app = alxia()
	.use(i18n)
	.get('/', ({ t, reply }) => reply(200, { title: t('home.title'), greeting: t('home.greeting', { name: 'Ada' }) }));

app.listen(3000);
```

A browser set to French gets `{"title":"Bienvenue","greeting":"Bonjour Ada"}`,
`/?lang=en` gets English whatever the browser says, and a client that names
no language the catalogues have gets the fallback's, English.
`t('home.titel')` does not compile.

## The signature

```ts
function createI18n<
	const C extends Catalogues,
	const Fallback extends keyof C & string,
	Ctx extends object = BaseContext,
>(
	options: I18nOptions<C, Fallback, Ctx>,
): Middleware<RequiresOf<Ctx, 'resolve'>, Promise<Next<LanguageContext<keyof C & string> & I18nContext<KeyOf<C[Fallback]>>>>> & {
	t: Translate<KeyOf<C[Fallback]>>;
	language: () => keyof C & string;
	supported: (keyof C & string)[];
	fallBackTo: (language: string) => void;
	chain: () => string[];
	setResources: (resources: Catalogues) => void;
};

// With an explicit Key: the keys are named, the catalogues may come later.
function createI18n<Key extends string = never, Language extends string = string, Ctx extends object = BaseContext>(
	options: RuntimeI18nOptions<Language, Ctx>, // without a Key, the options are refused with a message
): I18nMiddleware<Language, Key, RequiresOf<Ctx, 'resolve'>>;

interface I18nOptions<C extends Catalogues, Fallback extends keyof C & string, Ctx extends object = BaseContext>
	extends Omit<LanguageOptions<keyof C & string, Ctx>, 'supported' | 'fallback'> {
	readonly resources: C;
	readonly fallback: Fallback;
	readonly fallbacks?: (language: keyof C & string) => readonly string[];
}

interface RuntimeI18nOptions<Language extends string = string, Ctx extends object = BaseContext>
	extends Omit<LanguageOptions<Language, Ctx>, 'supported' | 'fallback'> {
	readonly languages?: readonly Language[];
	readonly resources?: Catalogues;
	readonly fallback: Language;
	readonly fallbacks?: (language: Language) => readonly string[];
}

type Catalogues = Readonly<Record<string, Readonly<Record<string, unknown>>>>;
type KeyOf<Catalogue> = …; // every key, dotted: 'home.title', nine levels deep
type Translate<Key extends string> = (key: Key, context?: TranslationContext) => string;
interface I18nContext<Key extends string> {
	readonly t: Translate<Key>;
}
```

`C` and `Fallback` are inferred from `resources` and `fallback`, and `Ctx`
from the type `resolve`'s parameter is annotated with: `RequiresOf<Ctx, 'resolve'>`,
`@softistx/alxia`'s, is what that annotation adds to `BaseContext`, and `Empty`
when `resolve` is absent or not annotated. See
[Reading the app's context](#reading-the-apps-context).

`createI18n()` returns two things in one value:

- **a middleware**: pass it to `app.use`. It runs on every request the app
  takes, and applies to what is declared **after** it, in the same app or
  [group](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/groups-and-plugins.md):
  the middlewares and the routes. It adds `t`, `language` and `languageSource`
  to their context;
- **`t()`, `language()` and `supported`**, to call where no context is at
  hand: a service, a model, a job. See [Outside a route](#outside-a-route).
  **`fallBackTo()`, `chain()` and `setResources()`** are covered by
  [The fallback chain](#the-fallback-chain) and
  [Catalogues loaded at runtime](#catalogues-loaded-at-runtime).

It also registers the request's language with `@softistx/i18n` — one source,
however many times `createI18n()` is called, so building an app per test
does not grow `@softistx/i18n`'s list; see [`@softistx/i18n`'s own `translate`](#softistxi18ns-own-translate).

## Options

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `resources` | `Catalogues` | required (optional with an explicit `Key`) | one catalogue per language; its keys are the languages the app supports |
| `fallback` | one of `resources`' keys | required | the language when no source names a supported one, and the catalogue whose keys type `t` |
| `fallbacks` | `(language) => readonly string[]` | none | the languages `t()` tries after the request's own and before `fallback`; see [The fallback chain](#the-fallback-chain) |
| `languages` | `readonly string[]` | `resources`' keys, else `[fallback]` | with an explicit `Key` only: the languages supported until `setResources()` gives catalogues |
| `order` | `readonly LanguageSource[]` | `['query', 'cookie', 'header']` | the sources read, in this order |
| `query` | `string` | `'lang'` | the query parameter: `?lang=fr` |
| `cookie` | `string` | `'language'` | the cookie read, and written by `persist` |
| `pathIndex` | `number` | `0` | the path segment the `path` source reads |
| `persist` | `boolean \| { maxAge?, secure? }` | `false` | a language the query named is kept in the cookie |
| `contentLanguage` | `boolean` | `true` | `Content-Language` on every response the middleware runs for |
| `resolve` | `(ctx: BaseContext & Ctx) => string \| undefined` | none | decides after every source, before `fallback`; annotate `ctx` to read what an earlier middleware adds |

Every option but `resources`, `fallback`, `fallbacks` and `languages` is `@softistx/alxia-language`'s, passed
through as it is; its [guide](https://github.com/softistx/alxia/blob/develop/packages/language/docs/guide.md)
details each one, how `Accept-Language` is negotiated, and the `Vary` the
middleware adds. `supported` is not an option here: it is `resources`' keys.

### `resources`

One catalogue per language, nested as deep as you like. A leaf is an
[ICU message](#messages); a key is its dotted path, `cart.items`:

```ts
import { createI18n } from '@softistx/alxia-i18n';

const en = {
	cart: {
		items: '{count, plural, =0 {No items} one {One item} other {# items}}',
		total: 'Total: {amount, number, ::currency/EUR}',
	},
};
const fr = {
	cart: {
		items: '{count, plural, =0 {Aucun article} one {Un article} other {# articles}}',
		total: 'Total : {amount, number, ::currency/EUR}',
	},
};

export const i18n = createI18n({ resources: { en, fr }, fallback: 'en' });
```

Catalogues kept in JSON files work as they are, typed keys included, with
`resolveJsonModule` in your `tsconfig.json`:

```ts
import { createI18n } from '@softistx/alxia-i18n';
import en from './locales/en.json';
import fr from './locales/fr.json';

export const i18n = createI18n({ resources: { en, fr }, fallback: 'en' });
```

`@softistx/i18n` ships catalogues of its own, in English and French: error
messages (`errors.not-found`, `errors.unauthenticated`, …), validation
messages, and `zod.*`. Spread its `resources` into yours to translate them
with the same `t`:

```ts
import { createI18n } from '@softistx/alxia-i18n';
import { resources as shared } from '@softistx/i18n';

const en = { ...shared.en, home: { title: 'Welcome' } };
const fr = { ...shared.fr, home: { title: 'Bienvenue' } };

export const i18n = createI18n({ resources: { en, fr }, fallback: 'en' });

i18n.t('errors.not-found'); // 'Could not find the requested resource.'
```

### `fallback`

The language of every request that names none the catalogues have, of
`i18n.t()` outside a request — and the catalogue that types the keys. It
must be one of `resources`' keys; anything else is a compile error:

```text
error TS2769: No overload matches this call.
  Overload 1 of 2, '(options: I18nOptions<…>): I18nMiddleware<…>', gave the following error.
    Type '"de"' is not assignable to type '"en" | "fr"'.
```

and, when a cast hides it from the compiler, an error when `createI18n()`
is called:

```text
TypeError: createI18n(): there is no catalogue for the fallback "de"
```

### The language options

To read the language from the path rather than the query:

```ts
import { alxia } from '@softistx/alxia';
import { createI18n } from '@softistx/alxia-i18n';

const i18n = createI18n({
	resources: { en: { home: { title: 'Welcome' } }, fr: { home: { title: 'Bienvenue' } } },
	fallback: 'en',
	order: ['path', 'header'],
});

export const app = alxia()
	.use(i18n)
	.get('/:lang/home', ({ t, reply }) => reply(200, t('home.title'))); // /fr/home → 'Bienvenue'
```

The middleware reads the segment; it does not route on it, so the routes
declare it.

### Reading the app's context

To speak the language a signed-in user saved, annotate `resolve`'s
parameter with what an earlier middleware added. `createI18n()` infers it from
the annotation — the languages and the keys are still inferred from
`resources` and `fallback` — and the middleware then requires it: an app that
does not give `user` before it cannot use it.

```ts
import { alxia, type BaseContext } from '@softistx/alxia';
import { createI18n } from '@softistx/alxia-i18n';

interface User {
	readonly language: string | null;
}

const i18n = createI18n({
	resources: { en, fr },
	fallback: 'en',
	order: ['query'], // the query decides first, then the user's saved language
	resolve: ({ user }: BaseContext & { user: User | null }) => user?.language ?? undefined,
});

export const app = alxia()
	.plugin(auth) // an app: derives user: User | null
	.use(i18n)
	.get('/', ({ t, reply }) => reply(200, t('home.title')));

alxia().use(i18n);
// error TS2345: … `user` is missing from the context: add a middleware that gives it before this one
```

This is `@softistx/alxia-language`'s check, carried through; its
[guide](https://github.com/softistx/alxia/blob/develop/packages/language/docs/guide.md#reading-the-apps-context)
details it. A `resolve` left unannotated reads `BaseContext` only, and the
middleware requires nothing. Annotated `any`, it is refused on every
app:
[`the plugin's resolve reads its context as any: annotate what it reads, or leave it unannotated`](troubleshooting.md#the-plugins-resolve-reads-its-context-as-any-annotate-what-it-reads-or-leave-it-unannotated).

## What the routes read

| Property | Type | Is |
| --- | --- | --- |
| `t` | `Translate<KeyOf<C[Fallback]>>` | translates into the request's language |
| `language` | `keyof C & string` | the request's language: `'en' \| 'fr'` |
| `languageSource` | `LanguageSource \| 'resolve' \| 'fallback'` | what decided it, from `@softistx/alxia-language` |

```ts
import { alxia } from '@softistx/alxia';
import { createI18n } from '@softistx/alxia-i18n';

const i18n = createI18n({
	resources: { en: { home: { title: 'Welcome' } }, fr: { home: { title: 'Bienvenue' } } },
	fallback: 'en',
});

export const app = alxia()
	.use(i18n)
	.get('/', ({ t, language, languageSource, reply }) =>
		reply(200, { title: t('home.title'), language, languageSource }),
	);
// GET /?lang=fr → {"title":"Bienvenue","language":"fr","languageSource":"query"}
```

They are in the context of every route, and of every `derive`, declared
after `.use(i18n)`. A standalone middleware (`defineMiddleware`) does not
know the app it is used on: it calls `i18n.t()`, which follows the request
([Outside a route](#outside-a-route)). A route declared before `.use(i18n)`
reads none of them:

```text
error TS2339: Property 't' does not exist on type 'Context<Empty, "/", Empty>'.
```

## Messages

Messages are ICU, formatted by `@softistx/i18n` with `intl-messageformat` in
the request's language. The second argument of `t` holds the values:

```ts
import { createI18n } from '@softistx/alxia-i18n';

const en = {
	greeting: 'Hello {name}',
	items: '{count, plural, =0 {No items} one {One item} other {# items}}',
	role: '{role, select, admin {an administrator} other {a member}}',
	total: 'Total: {amount, number, ::currency/EUR}',
};
const i18n = createI18n({ resources: { en }, fallback: 'en' });

i18n.t('greeting', { name: 'Ada' }); // 'Hello Ada'
i18n.t('items', { count: 3 }); // '3 items'
i18n.t('role', { role: 'admin' }); // 'an administrator'
i18n.t('total', { amount: 12.5 }); // 'Total: €12.50'
```

What `t` answers when it cannot do better — it never throws:

| Case | Answer |
| --- | --- |
| the key is in the request's catalogue | the message, formatted |
| the request's catalogue lacks the key | **the key itself**, `'home.title'` — not the fallback's message |
| a value the message names is missing, or the message is not valid ICU | the message unformatted, `'Hello {name}'`, and the error logged with `console.error` |

The values are not typed by the message: `t('greeting')` compiles, and
answers `'Hello {name}'` with this line in the log:

```text
The intl string context variable "name" was not provided to the string "Hello {name}"
```

A language whose catalogue is partial shows keys, not the fallback's
messages. Fill it from the fallback before passing it — a nested merge, as
a spread only replaces whole branches:

```ts
import { createI18n } from '@softistx/alxia-i18n';

type Tree = { readonly [key: string]: unknown };

const fill = (from: Tree, into: Tree): Tree =>
	Object.fromEntries(
		Object.entries(from).map(([key, value]) => {
			const own = into[key];
			return [
				key,
				typeof value === 'object' && value !== null && typeof own === 'object' && own !== null
					? fill(value as Tree, own as Tree)
					: (own ?? value),
			];
		}),
	);

const en = { home: { title: 'Welcome', subtitle: 'Good to see you' } };
const de = { home: { title: 'Willkommen' } }; // no subtitle yet

export const i18n = createI18n({ resources: { en, de: fill(en, de) }, fallback: 'en' });
// in German: t('home.subtitle') → 'Good to see you', not 'home.subtitle'
```

## Typed keys

`t` takes the dotted keys of the **fallback's** catalogue, and nothing
else:

```ts
import { createI18n } from '@softistx/alxia-i18n';

const en = { cart: { items: '{count, plural, one {One item} other {# items}}' } };
const fr = { cart: { items: '{count, plural, one {Un article} other {# articles}}', extra: 'Rien' } };

const i18n = createI18n({ resources: { en, fr }, fallback: 'en' });

i18n.t('cart.items', { count: 2 });
// @ts-expect-error: a typo
i18n.t('cart.itmes');
// @ts-expect-error: only in French
i18n.t('cart.extra');
```

```text
error TS2345: Argument of type '"cart.itmes"' is not assignable to parameter of type '"cart.items"'.
```

The keys are read from the catalogue's type. A catalogue typed
`Record<string, …>` — built at runtime, or annotated so — has no keys to
read, and `t` then takes any string. Declare catalogues as literals, import
them from JSON, or name the keys yourself:
[Catalogues loaded at runtime](#catalogues-loaded-at-runtime).

To type a function that receives `t`, or a key it is given, name the types
from the catalogue:

```ts
import { createI18n, type KeyOf, type Translate } from '@softistx/alxia-i18n';

const en = { cart: { items: '{count, plural, one {One item} other {# items}}' } };
export const i18n = createI18n({ resources: { en }, fallback: 'en' });

type Key = KeyOf<typeof en>; // 'cart.items'

export const describeCart = (t: Translate<Key>, count: number) => t('cart.items', { count });
```

`KeyOf` gives the keys of `@softistx/i18n`'s `Path`, nine levels deep; a section
nested deeper gives `section.${string}`, any key under it. The bound is what
lets a function generic over its catalogues hand them to `createI18n`:

```ts
import { alxia } from '@softistx/alxia';
import { type Catalogues, createI18n } from '@softistx/alxia-i18n';

export function translatedWith<const C extends Catalogues, const Fallback extends keyof C & string>(
	resources: C,
	fallback: Fallback,
) {
	return alxia()
		.use(createI18n({ resources, fallback }))
		.get('/', ({ language, reply }) => reply(200, language));
}
```

## The fallback chain

By default a key the request's catalogue lacks answers **itself**. Give
`t()` a chain of languages to try instead, with the `fallbacks` option and
`fallBackTo()`:

```ts
import { alxia } from '@softistx/alxia';
import { createI18n } from '@softistx/alxia-i18n';

const en = { home: { title: 'Welcome', soon: 'Coming soon' } };
const fr = { home: { title: 'Bienvenue' } };
const pt = { home: { title: 'Bem-vindo' } };
const ptBR = {};

export const i18n = createI18n({
	resources: { en, fr, pt, 'pt-BR': ptBR },
	fallback: 'en',
	fallbacks: (language) => (language === 'pt-BR' ? ['pt'] : []),
});

const app = alxia()
	.use(i18n)
	// the app knows more once the school is read: add its language for this request
	.derive(({ request }) => {
		i18n.fallBackTo(request.headers.get('x-tenant-language') ?? 'fr');
		return {};
	})
	.get('/', ({ t, reply }) =>
		reply(200, { title: t('home.title'), soon: t('home.soon'), chain: i18n.chain() }),
	);

// GET /?lang=pt-BR with x-tenant-language: fr
// → { "title": "Bienvenue", "soon": "Coming soon", "chain": ["pt-BR", "fr", "pt", "en"] }
```

`t(key)` tries, in this order and each language once:

1. the request's language;
2. the steps `fallBackTo()` added to this request, in the order added;
3. `fallbacks(language)`;
4. `fallback`.

It answers the key itself only when all of them miss. A step can be a
language with no catalogue (the school's, say): it simply misses, and still
appears in `chain()`.

- **`fallBackTo(language)`** is kept in the request's frame, so concurrent
  requests never see each other's steps. It does nothing outside a request.
  Call it as soon as the app knows — in a `derive` or the GraphQL `context` option — and
  before the `t()` calls it should affect.
- **`chain()`** returns that list for the request running (`[fallback]` plus
  `fallbacks(fallback)` outside one), for data the app labels itself: pick
  the first language of the chain a stored label has.
- **`@softistx/i18n`'s own fallback is never part of it.** `@softistx/i18n` 3 looks a
  missing key up in its global fallback language (`getFallbackLanguage()`);
  `t()` finds the language that holds the key itself, in the chain's order,
  and hands it over, so that fallback is neither tried first nor tried at all:
  a key that every language of the chain lacks answers itself.
- **Without `fallbacks` and without a `fallBackTo` call**, `t()` reads the
  request's language alone, as it always did; `chain()` still lists the
  language then `fallback`. `fallback` joins `t()`'s lookup as soon as the
  `fallbacks` option is given (even returning `[]`), or from the first
  `fallBackTo()` call of a request.

## Catalogues loaded at runtime

Catalogues read from a database or a file are typed `Record<string, …>`, so
`t` would take any string. Name the keys with a type argument instead, and
give the catalogues when you have them:

```ts
import { alxia } from '@softistx/alxia';
import { createI18n } from '@softistx/alxia-i18n';

type Key = 'home.title' | 'cart.items';

export const i18n = createI18n<Key>({ fallback: 'en' });

// at start-up, or whenever the catalogues change: all at once
export function load(rows: Record<string, Record<string, unknown>>) {
	i18n.setResources(rows);
}

load({
	en: { home: { title: 'Welcome' }, cart: { items: '{count} items' } },
	fr: { home: { title: 'Bienvenue' }, cart: { items: '{count} articles' } },
});

i18n.supported; // ['en', 'fr']

alxia()
	.use(i18n)
	.get('/', ({ t, reply }) => reply(200, t('cart.items', { count: 2 })));
// t('cart.itmes') does not compile: not a Key
```

- **`Key`** replaces the keys inferred from a literal catalogue. A literal
  `resources` with no type argument still infers them, as before. Name the
  languages too with a second type argument,
  `createI18n<Key, 'en' | 'fr'>(…)`; the third, `Ctx`, is `resolve`'s
  context (inference does not reach it once a type argument is given).
- **`languages`** seeds `supported` until the first `setResources()`; it
  defaults to `resources`' keys, else `[fallback]`.
- **`setResources(resources)`** replaces the catalogues atomically. The
  languages supported become its keys: `supported` is updated **in place**
  (the same array) and `@softistx/alxia-language` reads it for the next request. It
  throws a `TypeError`, changing nothing, when `resources` has no catalogue
  for `fallback` (so does `createI18n()` given such `resources`). On a literal
  catalogue its parameter is typed by the known languages, so `language`
  keeps its type.
- **Only the language-to-catalogue map is copied** (shallow), when given to
  `createI18n()` or `setResources()`: adding, replacing or removing a language
  in the object you passed changes nothing. Mutating a message inside a
  catalogue in place reaches the requests running; give new objects instead.
- **A request keeps the snapshot it started with**: one in flight when
  `setResources()` runs translates, `t` and `i18n.t()` alike, with the
  catalogues it began with; the next request gets the new ones. Outside a
  request, `i18n.t()` reads the current ones.

## Messages from a database

An app that keeps its messages in a collection (one row per key and
language, `{ key, language, text }`) writes the same few helpers each time.
They are here, over plain rows and a two-method store, so no database client
is a dependency.

### Declare the codes

```ts
import { defineCodes } from '@softistx/alxia-i18n';

export const authCodes = defineCodes('auth', ['forbidden', 'expired']);
type AuthCode = (typeof authCodes)[number]; // 'auth.errors.forbidden' | 'auth.errors.expired'
```

Write the area and the slugs as literals so that the union type is exact.

### Build a catalogue, with a stable version

```ts
import { catalogueOf, catalogueVersion, resolveCatalogue } from '@softistx/alxia-i18n';

const rows = [
	{ key: 'auth.errors.forbidden', language: 'en', text: 'Forbidden' },
	{ key: 'auth.errors.forbidden', language: 'fr', text: 'Interdit' },
	{ key: 'auth.errors.expired', language: 'en', text: 'Expired' },
];

catalogueOf(rows, 'fr'); // { auth: { errors: { forbidden: 'Interdit' } } }

const { chain, version, messages } = resolveCatalogue(rows, ['fr', 'en']);
messages(['auth.errors.expired']); // [{ code: 'auth.errors.expired', message: 'Expired' }]
catalogueVersion(chain) === version; // true
```

- The chain is `[own, fallback]`; a code comes from the first language that has it.
- `version` is the first 32 hex characters of the SHA-256 of the chain's JSON
  with every object's keys sorted. The order of the rows, or of the keys in a
  tree, never changes it; any text does. Hand it to clients as a cache key.
- `catalogueOf` throws on a key that is both a message and a branch
  (`auth` and `auth.errors.x`), on an empty segment (`a..b`, `''`) and on
  `__proto__`, `constructor`, `prototype`.
- A collection that keeps one row per code with its languages in a map
  (`{ _id, texts: { en, fr } }`) is flattened to rows first:

  ```ts
  const flat = rows.flatMap((r) =>
  	Object.entries(r.texts).map(([language, text]) => ({ key: r._id, language, text })),
  );
  ```
- The tree is the form `createI18n({ resources })` and `setResources()` take.

### Read one message, or a list of them

```ts
import { catalogueOf, has, messageAt, messagesOf, stableJson } from '@softistx/alxia-i18n';

const fr = catalogueOf(rows, 'fr');
const en = catalogueOf(rows, 'en');

messageAt(fr, 'auth.errors.forbidden'); // 'Interdit' (undefined when absent)
has(fr, 'auth.errors.expired'); // false
messagesOf([fr, en], ['auth.errors.expired', 'auth.errors.nope']);
// [{ code: 'auth.errors.expired', message: 'Expired' }]: each from the first tree that has it, a code none has is left out
stableJson({ b: 1, a: 2 }); // '{"a":2,"b":1}': the string `version` hashes
```

`messageAt` and `has` try a flat key (`'auth.errors.x': …`) before the
dotted path.

### Check the coverage at load time

```ts
import { assertCoverage, catalogueOf, defineCodes } from '@softistx/alxia-i18n';

const codes = defineCodes('auth', ['forbidden', 'expired']);
const rows = [{ key: 'auth.errors.forbidden', language: 'en', text: 'Forbidden' }];

const missing = assertCoverage(codes, catalogueOf(rows, 'en'), { onMissing: 'report' });
// ['auth.errors.expired']; without onMissing: 'report' it throws, naming them
```

`assertCoverage(codes, tree, { language?, onMissing? })` throws by default,
naming the codes and `language`; `onMissing: 'report'` returns the missing
codes instead. Run it after loading the rows: a declared code with no text in the fallback
language is otherwise left out of the catalogue without a sound.

To check every language, not only the fallback, loop over them with
`uncovered`:

```ts
import { catalogueOf, uncovered } from '@softistx/alxia-i18n';

for (const language of ['en', 'fr']) {
	const missing = uncovered(codes, catalogueOf(rows, language));
	if (missing.length > 0) console.warn(language, 'lacks', missing);
}
```

### Seed a migration

```ts
import { removeTexts, restoreTexts, seedsOf, upsertTexts, type TextStore } from '@softistx/alxia-i18n';

const store: TextStore = {
	async upsert(rows) {
		// e.g. bulkWrite of updateOne({ key, language }, { $set: { text } }, { upsert: true })
		console.log('upsert', rows.length);
	},
	async remove(keys) {
		// e.g. deleteMany({ key: { $in: keys } })
		console.log('remove', keys.length);
	},
};

const texts = { 'auth.errors.expired': { en: 'Expired', fr: 'Expiré' } };
seedsOf(texts); // [{ key, language: 'en', text }, { key, language: 'fr', text }]
await upsertTexts(store, texts);
await removeTexts(store, texts); // or removeTexts(store, ['auth.errors.expired'])
await restoreTexts(store, texts);
```

Texts go code first, `{ code: { en, fr } }`, and a code is dotted. `seedsOf`
throws on a language-first map (`{ en: { 'a.b': '…' } }`, which the `Texts`
type also refuses) and on a code that lacks a language another code has, so no
migration ships a half-translated code. The helpers write nothing when there
is nothing to write.

### `removeTexts` or `restoreTexts`

| the migration | `up` | `down` |
| --- | --- | --- |
| created codes | `upsertTexts(store, texts)` | `removeTexts(store, texts)`: the codes did not exist before |
| reworded existing codes | `upsertTexts(store, next)` | `restoreTexts(store, previous)`: the old wording comes back |

`removeTexts` on a rewording deletes messages that existed before the
migration; the rollback then leaves the codes with no text at all.

`down` cannot remove a language row that a rewording added: `restoreTexts`
only writes the previous wording back, so a language the old texts did not
have stays. Delete that row in the `down` by hand, or ship the new language
as its own migration of created codes.

## Outside a route

`i18n.t()` translates in the language of the request it runs in, and
`i18n.language()` says which; outside a request, both are the fallback's.
Nothing is passed down: the request's language follows every `await` and
every function the route calls, an event stream's generator included.

```ts
import { alxia } from '@softistx/alxia';
import { createI18n } from '@softistx/alxia-i18n';

const i18n = createI18n({
	resources: {
		en: { cart: { items: '{count, plural, one {One item} other {# items}}' } },
		fr: { cart: { items: '{count, plural, one {Un article} other {# articles}}' } },
	},
	fallback: 'en',
});

// a service, deep down: no language passed
async function describeCart(count: number) {
	await Bun.sleep(1);
	return i18n.t('cart.items', { count });
}

export const app = alxia()
	.use(i18n)
	.get('/cart', async ({ reply }) => reply(200, await describeCart(3))); // ?lang=fr → '3 articles'

i18n.language(); // 'en': no request here
```

The middleware reads the request's language, then runs the rest of the
chain inside it: everything after it knows the language, through every
`await`, and so does the answer to an error, since `i18n` settles `next()`.
Before it, `i18n.t()` and `i18n.language()` answer in the fallback:

| Where | `i18n.t()` answers in |
| --- | --- |
| a middleware, `derive` or route declared after `.use(i18n)`, before and after its `next()`, and what they call | the request's language |
| a middleware after it that catches an error | the request's language |
| a middleware after it, on a `404` or a `405` no route matched | the request's language |
| a middleware declared before `.use(i18n)`, in and out | the fallback: the language is not read yet |
| a route declared before `.use(i18n)` | the fallback: the middleware does not run for it |
| code outside any request: start-up, a timer, a queue consumer | the fallback: pass the language, see below |

An error-handling middleware translates an error's message with `i18n.t()`.
Declare it after `.use(i18n)` (and after the observers, `logger()` and
`telemetry()`):

```ts
import { alxia, defineMiddleware, HttpError } from '@softistx/alxia';
import { createI18n } from '@softistx/alxia-i18n';
import { resources as shared } from '@softistx/i18n';

const i18n = createI18n({ resources: { en: shared.en, fr: shared.fr }, fallback: 'en' });

export const app = alxia()
	.use(i18n)
	.use(
		defineMiddleware(async ({ reply }, next) => {
			try {
				return await next();
			} catch (error) {
				if (error instanceof HttpError && error.status === 404)
					return reply(404, { error: i18n.t('errors.not-found') });
				throw error;
			}
		}),
	)
	.get('/users/:id', () => {
		throw new HttpError(404, {});
	});
// GET /users/1?lang=fr → 404 {"error":"Impossible de trouver la ressource demandée."}
```

Outside any request, a job that knows its user's language uses
`@softistx/i18n`'s `createTranslator` on the same catalogues, with that
language:

```ts
import { createI18n, type KeyOf } from '@softistx/alxia-i18n';
import { createTranslator } from '@softistx/i18n';

const en = { mail: { subject: 'Your order {id}' } };
const fr = { mail: { subject: 'Votre commande {id}' } };
const resources = { en, fr };

export const i18n = createI18n({ resources, fallback: 'en' });

const translator = createTranslator<KeyOf<typeof en>>(resources);
translator('mail.subject', { id: 42 }, 'fr'); // 'Votre commande 42'
```

`createTranslator`'s third argument is any language string (`@softistx/i18n` 3's
`Language` is `string`). Unlike `t()`, that translator looks a missing key, or a
language with no catalogue, up in `@softistx/i18n`'s own fallback language
(`getFallbackLanguage()`, `'en'` unless `setFallbackLanguage()` changed it)
before answering the key.

## `@softistx/i18n`'s own `translate`

`createI18n()` registers the request's language as a language source of
`@softistx/i18n`. Its `getLanguage()` and `translate` — and every package that
translates through them — answer in the alxia request's language, for a language `@softistx/i18n` has a
catalogue for:

```ts
import { alxia } from '@softistx/alxia';
import { createI18n } from '@softistx/alxia-i18n';
import { getLanguage, translate, resources as shared } from '@softistx/i18n';

const i18n = createI18n({ resources: { en: shared.en, fr: shared.fr }, fallback: 'en' });

export const app = alxia()
	.use(i18n)
	.get('/', ({ reply }) => reply(200, { language: getLanguage(), message: translate('errors.not-found') }));
// GET /?lang=fr → {"language":"fr","message":"Impossible de trouver la ressource demandée."}
```

Its limits are `@softistx/i18n`'s:

- **It speaks the languages it has a catalogue for.** `en` and `fr`, and any
  you give it with `registerCatalogue('de', catalogue)`. A request in `de`
  with no registered catalogue is not one of them, and `getLanguage()` answers
  as if no source had: its fallback language.
- **Its fallback is `'en'`, not yours**, until `setFallbackLanguage()` says
  otherwise (it throws a `RangeError` for a language with no catalogue).
  Outside a request, or before the language is read, `getLanguage()` answers
  that language even when your `fallback` is `'fr'`. Its `translate` also
  looks a key the language lacks up there; `i18n.t()` does not, it follows
  [your chain](#the-fallback-chain) and answers the key.
- **It hears one middleware.** With two `createI18n()` on one app, it follows
  the language the first one read — its fallback included, when the
  request named a language only the second supports.

## Caching

A response in the request's language varies by what decided it. The
middleware says so in `Vary` — `Accept-Language, Cookie` with the default `order` —
and a cache in front of it needs the same headers:

```ts
import { alxia } from '@softistx/alxia';
import { cache } from '@softistx/alxia-cache';
import { createI18n } from '@softistx/alxia-i18n';

const i18n = createI18n({
	resources: { en: { home: { title: 'Welcome' } }, fr: { home: { title: 'Bienvenue' } } },
	fallback: 'en',
});

export const app = alxia()
	.use(i18n)
	.use(cache({ ttl: 60, vary: ['accept-language', 'cookie'] }))
	.get('/', ({ t, reply }) => reply(200, t('home.title')));
```

## Testing

`app.request()` takes the header a browser sends, or the query:

```ts
import { expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createI18n } from '@softistx/alxia-i18n';

const i18n = createI18n({
	resources: { en: { home: { title: 'Welcome' } }, fr: { home: { title: 'Bienvenue' } } },
	fallback: 'en',
});
const app = alxia()
	.use(i18n)
	.get('/', ({ t, reply }) => reply(200, t('home.title')));

test("answers in the browser's language", async () => {
	const response = await app.request('/', { headers: { 'accept-language': 'fr-FR,fr;q=0.9' } });
	expect(await response.text()).toBe('Bienvenue');
	expect(response.headers.get('content-language')).toBe('fr');
});

test('answers in the fallback when nothing names a language', async () => {
	expect(await (await app.request('/')).text()).toBe('Welcome');
});
```

## A realistic setup

Catalogues in JSON, `@softistx/i18n`'s shared messages spread in, a service
that translates without being passed a language, errors rendered in the
request's language, and a language switcher that sticks:

```ts
// src/i18n.ts
import { createI18n } from '@softistx/alxia-i18n';
import { resources as shared } from '@softistx/i18n';
import ownEn from './locales/en.json';
import ownFr from './locales/fr.json';

export const i18n = createI18n({
	resources: { en: { ...shared.en, ...ownEn }, fr: { ...shared.fr, ...ownFr } },
	fallback: 'en',
	persist: { secure: Bun.env.NODE_ENV !== 'development' }, // read at runtime: bun build inlines process.env
});
```

```ts
// src/app.ts
import { alxia, defineMiddleware, HttpError } from '@softistx/alxia';
import { i18n } from './i18n';

const carts = new Map<string, string[]>([['c1', ['book', 'pen']]]);

// a service: no language passed
const describeCart = (items: readonly string[]) => i18n.t('cart.items', { count: items.length });

export const app = alxia()
	.use(i18n)
	.use(
		defineMiddleware(async ({ reply }, next) => {
			try {
				return await next();
			} catch (error) {
				if (error instanceof HttpError && error.status === 404)
					return reply(404, { error: i18n.t('errors.not-found') });
				throw error;
			}
		}),
	)
	.get('/carts/:id', ({ params, reply }) => {
		const items = carts.get(params.id);
		if (items === undefined) throw new HttpError(404, {});
		return reply(200, { items, summary: describeCart(items) });
	});

app.listen(3000);
```

With `locales/en.json` holding
`{ "cart": { "items": "{count, plural, =0 {No items} one {One item} other {# items}}" } }`,
`/carts/c1?lang=fr` answers `{"items":["book","pen"],"summary":"2 articles"}`
and sets the `language` cookie, so `/carts/c2` — without the query —
answers `404 {"error":"Impossible de trouver la ressource demandée."}`.

When something does not answer in the language you expected, see
[Troubleshooting](troubleshooting.md).
