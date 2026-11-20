# @softistx/alxia-i18n documentation

The [package README](../README.md) is the short version. This folder is
the long one: the catalogues and every option, what the routes behind the
middleware read, how messages are formatted and keys typed, where the
request's language reaches and where it does not, and what to do when a
response shows a key or the wrong language.

| Page | Read it when |
| --- | --- |
| [Guide](guide.md) | writing the catalogues, choosing where the language is read from, falling back to other languages key by key, loading catalogues at runtime, reading a user's saved language from an earlier middleware, typing a function that translates, keeping messages in a database (`defineCodes`, catalogue version, seeds, coverage check), translating in a service or an error-handling middleware, caching the responses, or testing them |
| [Troubleshooting](troubleshooting.md) | `createI18n()` threw at start-up, `tsc` refused a key, an option or `use(i18n)`, a function generic over its catalogues hit TS2589, the log shows an ICU error, `fallBackTo()` or `setResources()` seems to do nothing, a response shows a key or the wrong language, or a database-backed catalogue refuses a key, a seed or a declared code with no text |
| [Roadmap](roadmap.md) | wondering what is coming, and what is not planned |
