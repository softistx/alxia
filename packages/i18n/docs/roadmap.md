# Roadmap

What `@softistx/alxia-i18n` gives an app, and what is coming. This page is a
direction, not a commitment: the version something shipped in is the only
number on it. Every release, with each change it made, is in
[`CHANGELOG.md`](https://github.com/softistx/alxia/blob/develop/packages/i18n/CHANGELOG.md).

## Now

- **Moving to the `@softistx` scope.** The package is now `@softistx/alxia-i18n` (it was `@alxia/i18n`). Same code and API; replace the dependency and the imports ([migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md)). The old name is deprecated.

## Next

- **Hot reload of the catalogues.** `@softistx/i18n` gets a `CatalogueSource`,
  `load()` for the catalogues and `version()` for a cheap version string,
  and a watcher that polls `version()` and calls `onChange` when it moves;
  `@softistx/alxia-i18n` then feeds the result to `setResources()`, so an app picks
  up edited catalogues without a restart and a request in flight keeps the
  ones it started with. Needs the `setResources()` of 0.4.0; the `version` of `resolveCatalogue()` (0.6.0) is the cheap string `version()` can return for a database-backed catalogue. Waits on
  [softistx/nxgt-core#326](https://github.com/softistx/nxgt-core/issues/326).

## Later

Nothing scheduled yet.

## Not planned

- **A runtime dependency.** `@softistx/alxia-i18n` declares no dependency, only
  peers — `@softistx/alxia`, `@softistx/alxia-language`, `@softistx/i18n` and `typescript`:
  it is built on their public APIs and Node's `AsyncLocalStorage`.

## Shipped

### 0.6.0

- **A catalogue from database rows.** `catalogueOf` and `resolveCatalogue`
  build a language's message tree, its fallback chain and a stable `version`
  (the first 32 hex characters of the SHA-256 of the key-sorted JSON) from
  `{ key, language, text }` rows, with no database client.
- **Codes and a load-time check.** `defineCodes(area, slugs)` gives typed
  `<area>.errors.<slug>` literals; `assertCoverage` and `uncovered` refuse, or
  report, a declared code with no text.
- **Migration seeds.** `seedsOf`, `upsertTexts`, `removeTexts` (codes the
  migration created) and `restoreTexts` (a rewording) over a two-method
  `TextStore`; texts go code first and a language-first map is refused.
- `has` and `messageAt` are exported.

### 0.5.0

- **On `@softistx/i18n` `^3.2.0`.** (now `^3.2.1`) The peer moved from `@nxgt/i18n`, which gets
  no new version, to the `@softistx` scope on npmjs: replace
  one by the other.

### 0.4.0

- **On `@softistx/i18n` 3 (breaking: bump it to `^3.0.0` everywhere).** The peer range is `^3.0.0`. `t()` walks the chain
  alone and hands `@softistx/i18n` the language that holds the key, so its new
  global fallback lookup (`setFallbackLanguage()`) never answers in place of
  the chain, and a key no language holds still answers itself. A language is
  any string; `@softistx/i18n` speaks a language added with `registerCatalogue()`.
- **A key-level fallback chain.** The `fallbacks` option, `i18n.fallBackTo()`
  for one request and `i18n.chain()`: `t()` tries the request's language, the
  request's steps, `fallbacks(language)`, then `fallback`, and answers the key
  only when all miss.
- **Catalogues loaded at runtime, keys typed.** `createI18n<Key>({ fallback })`
  names the keys, `i18n.setResources()` swaps the catalogues atomically,
  `supported` follows, and a request keeps the ones it started with.

### 0.3.0

- **A middleware, not a plugin (0.4).** `app.use(createI18n({ ... }))` runs on every request, a 404 included; its `t()` works in every middleware after it and in the answer to an error. `app.plugin(i18n)`, the deprecated plugin form, was removed with alxia 0.5: give it to `use`.

### 0.1.0

- **Translations as one plugin.** `alxia().use(createI18n({ resources, fallback }))`
  gives the routes after it `t`, bound to the request's language, and
  `language`, typed as one of the catalogues' languages.
- **The request's language, found by `@alxia/language`.** The query, a
  cookie, `Accept-Language`, then `fallback`; its options pass through.
- **A preference an earlier plugin knows.** Annotate `resolve`'s parameter —
  `({ user }: BaseContext & { user: User }) => user.language` — and it reads
  what an earlier plugin added; an app that does not give it cannot use the
  plugin, and one annotated `any` is refused. The languages and keys stay
  inferred from `resources` and `fallback`.
- **Keys typed by your catalogue.** `t` takes the dotted keys of the
  fallback's catalogue, from a literal or a JSON file, and refuses a typo.
- **ICU messages.** Plurals, selects and numbers, formatted by `@softistx/i18n`
  in the request's language; a missing key answers itself, a message that
  cannot be formatted is logged and answered as it is.
- **`t()` anywhere a request runs.** The plugin's own `t()` and
  `language()` follow the request through every `await` — a service, a
  model — and answer in the fallback outside one.
- **`@softistx/i18n` speaks it too.** The request's language is registered as
  one of `@softistx/i18n`'s sources, so its `getLanguage()` and `translate`
  follow the alxia request.
