# An API's refusals, worded for the page

This page covers how an app that calls a GraphQL API words that API's refusals
for its pages: the error's shape (and a REST API's RFC 9457 problem replies), the request id it carries, the page a
request is for, the catalogue store of the API's messages, the form checks in
the API's words, the provider that fills the catalogue, the wording of a
refusal, the loaders, the error page and the actions that answer with it, the JSON those actions read and the fetcher hook that posts it, calling the API from a loader, and keeping the API's catalogue fresh.
The code is in `@softistx/alxia-react-router/errors`, which has no UI. Its one runtime
import is `react-router`, never `@softistx/alxia`, so a page can import it
(`boundary.spec.ts` checks the built files).

- [What the subpath holds](#what-the-subpath-holds)
- [Recognising an API error](#recognising-an-api-error)
- [A REST API's problem replies](#a-rest-apis-problem-replies)
- [The request id](#the-request-id)
- [The page a request is for](#the-page-a-request-is-for)
- [The catalogue store](#the-catalogue-store)
- [Form checks in the API's words](#form-checks-in-the-apis-words)
- [Wording a refusal](#wording-a-refusal)
- [Loaders and the error page](#loaders-and-the-error-page)
- [Actions](#actions)
- [JSON actions and CSRF](#json-actions-and-csrf)
- [Calling the API from a loader](#calling-the-api-from-a-loader)
- [Keeping the catalogue fresh](#keeping-the-catalogue-fresh)

## What the subpath holds

| export | what it is |
| --- | --- |
| `ApiErrorLike`, `isApiErrorLike(error)` | the shape of `@softistx/graphql-client`'s `ApiError`, and the test for it |
| `isStaleVersion(error)` | whether `error` is an API's refusal of an out-of-date update: an `ApiErrorLike` with status 409 whose `code` ends with `.errors.stale-version`; false for any other value |
| `ApiErrorEntryLike`, `ApiErrorExtensionsLike`, `ApiErrorParamsLike`, `ApiFieldErrorLike` | one error of the response, its `extensions`, their `params`, and one refused field |
| `waitMinutes(extensions)` | the minutes of a throttle's wait: `minutes` (at least one), else `retryAfter` rounded up to minutes |
| `retryAfterOf(error)` | the seconds a 429 asks to wait, for a countdown on your own forms: `retryAfter` of the first error's `params`, else of its `extensions`, rounded up and held at a day; `undefined` when none is usable |
| `attemptsLeftOf(error)` | the tries a refused code leaves, as `@softistx/janus` counts them: `extensions.attemptsLeft` of the first error, else `params.attemptsLeft`; `undefined` when it is not a whole number from 0 up, or when the refusal is throttled (a rate limit spends no try) |
| `isThrottledReason(error)` | whether the first error's `extensions.reason` (else `params.reason`) is `'throttled'`: a rate limit that asks to wait, whatever its code; use it in a `refused` callback to skip any tries-left logic |
| `REQUEST_ID_HEADER`, `requestIdOf(response)` | the header an API echoes on every response, and its value |
| `nextOf(url)` | the page a request is for, as `next` carries it back after sign-in |
| `FormErrors` | what a form action answers when the API refused the input |
| `routeError(error, options?)`, `errorRequestId(error)`, `RouteErrorData`, `RouteErrorOptions` | what a loader throws for the API's error, and the support reference its error page reads |
| `isRouteRefusal(value)`, `routeRefusalStatus(value)`, `RouteRefusal`, `DataRefusal` | the test for a caught React Router `data(body, { status })` value or `Response`, and its status |
| `problemError(reply, options?)`, `ProblemError`, `isProblemErrorLike`, `ProblemErrorLike`, `ProblemReply`, `ProblemErrorOptions` | the typed error of a REST API's RFC 9457 problem reply, built from `{ status, data }`; `routeError` and `apiCallFailure` recognise it |
| `createApiMessages`, `ApiMessages`, `ApiMessagesOptions`, `CatalogueMessage(s)`, `ParamKind`, `MessageFormat`, `MessageValues` | the catalogue of the API's messages, held by the app |
| `apiCodeResolver`, `ApiCodeResolver`, `ApiCodeResolverOptions`, `CodeIssueLike` | the words of a form's checks, from that catalogue; `CodeIssueLike` is the issue a custom `codeOf` receives |
| `ApiMessagesProvider`, `ApiMessagesProviderProps` | fills the catalogue in the browser from the root's data |
| `createApiErrors`, `ApiErrors`, `ApiErrorsOptions` | what a page says of a refusal, from that catalogue: the message, the fields, the status |
| `ApiRefusal` | a refused call as a page says it: `{ message, status }` |
| `RefusalRow`, `RefusalResponseOptions`, `RefusalResponse` | the table, the options and the answer of `refusalResponse` |
| `requireSameSite(request, from?)`, `SameSiteOptions` | the same-site guard for any POST, form or JSON |
| `jsonActions({ origin? })`, `JsonActions`, `JsonActionsOptions` | `readJson`, `requireJsonPost` and `readInput` for the actions: JSON only, from this site only |
| `useJsonFetcher(key?, action?)`, `JsonBody` | a fetcher that posts JSON: `{ fetcher, post(body, to?), busy }` |
| `apiCallFailure(error, options)`, `CallFailureOptions`, `operationName(document)`, `DocumentLike` | what a failed call to the API becomes for a loader to throw, logged with the request id, and the operation's name for the log |
| `createErrorCatalogue`, `ErrorCatalogue`, `ErrorCatalogueOptions`, `CatalogueReply` | reads the API's catalogue into the store and keeps it fresh: `fresh`, `freshAll`, `warm`, `clientMessages`; `reset`, `settled`, `heldVersion` and the `now` parameters are for tests |
| `StandardSchemaV1` | the Standard Schema v1 type `readInput` takes, declared here (type only; `readInput`'s output is inferred from the schema's `~standard.types`) |

## Recognising an API error

The subpath does not depend on `@softistx/graphql-client`. `isApiErrorLike` tests
an `Error` named `ApiError` that has an `errors` array, like the client's
`isApiError`, plus a numeric `status`, which `ApiErrorLike` promises. It holds
when two copies of the client are installed.

```ts
import { isApiErrorLike } from '@softistx/alxia-react-router/errors';

export function codeOf(error: unknown) {
	return isApiErrorLike(error) ? error.code : undefined;
}
```

`isStaleVersion` recognises the refusal of an update whose version is out of
date: a 409 whose code ends with `.errors.stale-version`.

```ts
import { isStaleVersion } from '@softistx/alxia-react-router/errors';

export function needsReload(error: unknown) {
	return isStaleVersion(error);
}
```

An `ApiError` is assignable to `ApiErrorLike` as it is. The shape's code is
the API's own `<module>.errors.<slug>`, such as `todos.errors.title-taken`
or `userProfiles.errors.slug-taken` (the module is kebab-case or camelCase).

`waitMinutes` reads a throttle's wait the way the API words it: the
`minutes` of `extensions.params` or beside it, at least one, else the
`retryAfter` seconds rounded up.

```ts
import { waitMinutes } from '@softistx/alxia-react-router/errors';

waitMinutes({ retryAfter: 90 }); // 2
waitMinutes({ params: { minutes: 4 } }); // 4
```

### The seconds a 429 asks to wait

`retryAfterOf(error)` reads the wait of a rate-limited call in seconds, from
`retryAfter` in the first error's `extensions.params`, else in its
`extensions`. Only a finite number from 0 or a decimal string counts; it is
rounded up and held at a day (86 400). It answers `undefined` when the API sent
no usable value, so a form can fall back to `waitMinutes` or to no countdown.
`/session`'s flows return the same value as `retryAfter` on a `throttled`
answer; use `retryAfterOf` on your own actions (sign-up, set password, any
rate-limited mutation).

```ts
import { data } from 'react-router';
import { isApiErrorLike, retryAfterOf } from '@softistx/alxia-react-router/errors';

export async function action({ request }: { request: Request }) {
  try {
    await signUp(await request.json());
  } catch (error) {
    if (isApiErrorLike(error) && error.status === 429) {
      return data({ retryAfter: retryAfterOf(error) }, { status: 429 });
    }
    throw error;
  }
}
```

### The tries a code leaves

A wrong second-factor or step-up code is refused with `@softistx/janus`'s
`CODE_INVALID` and the tries left in `extensions.attemptsLeft`.
`attemptsLeftOf(error)` reads that count from the first error, else from its
`params`, and answers `undefined` for anything that is not a whole number from
0 up (a string, a negative number, a missing key). `0` is a count: no try is
left.

```ts
import { attemptsLeftOf } from '@softistx/alxia-react-router/errors';

attemptsLeftOf(error); // 3 after a wrong code, 0 on the last, undefined if uncounted
```

A throttled refusal (`reason: 'throttled'`) spends no try, so
`attemptsLeftOf` answers `undefined` for it even when the API sends
`attemptsLeft: 0` beside it: a challenge that is only rate-limited is not
spent. `isThrottledReason(error)` is the same test, exported for a `refused`
callback that handles the wait apart from the tries:

```ts
import {
	attemptsLeftOf,
	isThrottledReason,
	retryAfterOf,
	type ApiErrorLike,
} from '@softistx/alxia-react-router/errors';

// A throttled code asks to wait; any other refusal says the tries it leaves.
const reading = (error: ApiErrorLike) =>
	isThrottledReason(error)
		? { retryAfter: retryAfterOf(error) }
		: { attemptsLeft: attemptsLeftOf(error) };
```

[`signInFlow`'s `codeRefusal`](session.md#the-second-factor) words it for a
sign-in's code page, and tells a throttled refusal
(`reason: 'throttled'`, with `retryAfter`) as a wait.

## A REST API's problem replies

An API that answers `application/problem+json` (RFC 9457) through an
OpenAPI client has no GraphQL `errors`. Turn its `{ status, data }` reply into
a typed error with `problemError`:

```ts
import { problemError, routeError } from '@softistx/alxia-react-router/errors';

// A reply from an OpenAPI client.
const reply = {
	status: 409,
	data: { type: 'about:blank', title: 'Conflict', detail: 'item exists' },
};
const error = problemError(reply, { requestId: 'req-1' });
error.status; // 409
error.title; // 'Conflict'
error.detail; // 'item exists'
error.message; // 'item exists' (the detail, else the title)
throw routeError(error); // 401, 403, 404 and 503 become route errors
```

A body that is not a problem document (empty, text, no string `title`) gives
the title `Error <status>`. `routeError` words a routed status like an
`ApiError`, with the `message` and the `requestId` (a problem has no `code`),
and `apiCallFailure` returns it as it is, with `requestId` set and a log line.
`isProblemErrorLike` recognises it by its `name`, so it holds across two copies
of the package.

## Recognising a thrown refusal

A route can throw a React Router `data(body, { status })` value (the consent
route's action does, on a 400 or the viewer callback's 401) or a `Response`.
`isRouteRefusal` narrows a caught value to one of them, and `routeRefusalStatus`
reads its status, so no check on React Router's internals is needed.

```ts
import { isRouteRefusal, routeRefusalStatus } from '@softistx/alxia-react-router/errors';

export async function action(run: () => Promise<unknown>) {
	try {
		return await run();
	} catch (value) {
		if (routeRefusalStatus(value) === 401) return { signedOut: true };
		if (isRouteRefusal(value) && !(value instanceof Response)) {
			console.warn(value.init.status, value.data);
		}
		throw value;
	}
}
```

Any thrown `Response` counts, whatever its status (a route may throw a redirect), so read the status before treating it as an error. A plain `Error`, a non-object, or a `data()` with no status is not a refusal. The `data()` test reads React Router's `type` and `init.status`; its spec builds the value with the real `data()`, so a change there fails it.
`@softistx/alxia-react-router/oauth` re-exports both.

## The request id

An API that echoes `x-request-id` lets a page tell the user which request
failed, and the API's log find it.

```ts
import { requestIdOf } from '@softistx/alxia-react-router/errors';

export function idOf(response: Response) {
	return requestIdOf(response); // undefined when the API sent none
}
```

## The page a request is for

On a client navigation, `request.url` is `/todos/list.data?q=a&_routes=…`
(`/_.data` for `/`), React Router's single-fetch details. `nextOf` returns the
page itself, for the `next` a sign-in carries back. It never starts with two
slashes (`//evil.com` and `/\evil.com` both read as another site to a
redirect), but it is not a validation: an app must still check `next` before
redirecting to it after sign-in.


```ts
import { nextOf } from '@softistx/alxia-react-router/errors';

nextOf('https://app.test/todos/list.data?q=a&_routes=root'); // '/todos/list?q=a'
```

## The catalogue store

An API that words its refusals by code (`todos.errors.title-taken`) can list
its messages: the uninterpolated ICU text, and the kind of each argument.
`createApiMessages` holds them for the languages the app speaks. It is an
instance, not module state, so a spec makes its own and two copies of the
package never split it. Make one in a module of its own:

```ts
// app/api-messages.ts
import { formatMessage } from '@nxgt/material/i18n';
import { createApiMessages } from '@softistx/alxia-react-router/errors';

export const apiMessages = createApiMessages<'en' | 'fr'>({
	format: formatMessage,
});
```

`format` is the app's ICU formatter, the engine of its own translator, so the
API's messages and the app's read alike. It is called as
`format(message, language, values, { onError })` and reports a message it
could not format to `onError`; material's `formatMessage` fits as it is.

```ts
apiMessages.set('en', {
	'todos.errors.items-outside-list': {
		message: '{count, plural, one {One item is} other {# items are}} outside {name}.',
		params: [
			{ name: 'count', kind: 'PLURAL' },
			{ name: 'name', kind: 'TEXT' },
		],
	},
});

apiMessages.apiMessage('todos.errors.items-outside-list', { count: '3', name: 'Home' }, 'en');
// '3 items are outside Home.'
```

The `kind` of an argument says what to supply without parsing the message: a
`DATE` given as `YYYY-MM-DD` becomes a local `Date` (by calendar parts, so
the day is the same in every time zone), and a `NUMBER` or `PLURAL` given as a
numeric string a number. `apiMessage` returns `undefined` for a code the store
lacks or a message that cannot be formatted with those values (a missing
argument, a day it cannot read), so the caller falls back to the message the
API already worded.

`set(language, messages)` replaces a language, which is what a server does
with the whole catalogue. `add` merges, which is what the browser does with
the few messages its forms word. `clear` forgets everything, for specs.

In the browser, `ApiMessagesProvider` adds the messages the root's data
carries (`value` is the root loader's data, `messages` the store to fill) before the children render, since the resolver reads them
synchronously. It is a plain function with no JSX, and it imports React for its
types only:

```tsx
// app/root.tsx
import { ApiMessagesProvider } from '@softistx/alxia-react-router/errors';
import { apiMessages } from './api-messages';

export default function App({ loaderData }: Route.ComponentProps) {
	return (
		<ApiMessagesProvider messages={apiMessages} value={loaderData.apiMessages}>
			<Outlet />
		</ApiMessagesProvider>
	);
}
```

It writes in the browser only. A server render leaves the store as it is,
because the server holds the whole, fresher catalogue and a render's data may
be older than it.

## Form checks in the API's words

A form validates before it posts, and a check that mirrors the API's rule
should read as the API words it. A refinement carries the API's code in
`params.code`, and `apiCodeResolver` turns that into the catalogue's text:

```ts
// app/code-resolver.ts
import { apiCodeResolver } from '@softistx/alxia-react-router/errors';
import { apiMessages } from './api-messages';
import { getLanguage, translate } from './i18n';

export const CODE_RESOLVER = apiCodeResolver(apiMessages, {
	translate,
	language: getLanguage,
});
```

```tsx
import { useCodeResolver } from '@nxgt/material/components';

const schema = z.object({ title: z.string() }).refine(isFree, {
	path: ['title'],
	params: { code: 'todos.errors.title-taken' },
});

const resolver = useCodeResolver(schema, CODE_RESOLVER);
```

The result is `{ translate, codeOf }`, assignable to material's
`CodeResolverOptions`. An API code (`<module>.errors.<slug>`) takes the
catalogue's message in the page's language; any other key takes the app's
`translate`; a code the catalogue lacks comes back as it is, so the form
library words the issue with its own locale and never shows the code. Make
it once, at module scope: a new function re-creates the resolver.

Two options adapt it. `codeOf(issue)` says which code an issue carries (the
refinement's `params.code` by default); an app that also words an empty field
as the API's `validation.errors.required` passes its own. `isApiCode(key)`
says which keys are API codes (`<module>.errors.<slug>` by default, the
module in kebab-case or camelCase).

```ts
import { apiCodeResolver } from '@softistx/alxia-react-router/errors';
import { apiMessages } from './api-messages';
import { getLanguage, translate } from './i18n';

export const CODE_RESOLVER = apiCodeResolver(apiMessages, {
	translate,
	language: getLanguage,
	// An empty string field is the API's "required" refusal.
	codeOf: (issue) =>
		issue.code === 'too_small' && issue.origin === 'string'
			? 'validation.errors.required'
			: (issue.params?.code as string | undefined),
	// Only the API's own modules are worded by the catalogue.
	isApiCode: (key) => /^(todos|validation)\.errors\./.test(key),
});
```

The codes a browser can word are the ones the root's data brought, so the
app lists the few its forms use. A code missing from that list shows its
fallback ([troubleshooting](../troubleshooting.md#a-forms-own-check-shows-the-code-todoserrors-instead-of-words)).

## Wording a refusal

An action or a loader that calls the API meets a refusal as an `ApiError`.
`createApiErrors` says it in the page's language, from the catalogue the app
keeps. Make one beside the catalogue:

```ts
// app/api-errors.ts
import { createApiErrors } from '@softistx/alxia-react-router/errors';
import { apiMessages } from './api-messages';
import { translate } from './i18n';

export const apiErrors = createApiErrors<'en' | 'fr'>({
	messages: apiMessages,
	// The app's own word for an API it cannot reach: never an API code.
	unavailable: (language) => translate('app.error.unavailable', language),
});
```

- `apiErrorMessage(error, language)` is the catalogue's text of the error's
  code with its `params` filled in (`extensions.params` over the extensions
  themselves), else the message the API already worded.
- `fieldErrors(error, language)` is the message of each refused field by
  input path, from `extensions.fields`; a refusal that names one field
  (`extensions.field`) gives it the error's message. It is a `FormErrors`'
  `fieldErrors`.
- `apiRefusal(error, language)` is what a failed call says to the user, as
  `{ message, status }` (an `ApiRefusal`): the refusal's message with its
  status, or `unavailable` with 503 for a 503 `Response` (an API that could
  not be reached). It is `undefined` for anything else, which the caller
  rethrows.
- `translateCode(code, fallback, language, values?)` words one code; use it
  for a code the app words itself, such as a mail throttle's
  `notes.errors.too-many-attempts` with `{ minutes: waitMinutes(extensions) }`.

```ts
import { data } from 'react-router';
import { apiErrors } from './api-errors';
import type { Route } from './+types/todos';

// Your own call to the API, declared here as a stub.
declare function createTodo(input: unknown): Promise<void>;

export async function action({ request }: Route.ActionArgs) {
	try {
		await createTodo(await request.json());
		return { ok: true };
	} catch (error) {
		const refusal = apiErrors.apiRefusal(error, 'en');
		if (!refusal) throw error;
		return data(
			{ formError: refusal.message },
			{ status: refusal.status },
		);
	}
}
```

Two options are for an API that is stricter than the default. An error with
no API code (a raw `BAD_USER_INPUT`, from a constraint that failed before the
API's validation layer) says the API's own message unless the app gives
`refused`, its generic refusal, which then replaces it; the raw message is
never shown. `byCode` words given codes in the app's own way, for refusals
whose params differ and name no field, such as a query's depth or cost:

```ts
export const apiErrors = createApiErrors<'en' | 'fr'>({
	messages: apiMessages,
	unavailable: (language) => translate('app.error.unavailable', language),
	refused: (language) => translate('app.error.refused', language),
	byCode: {
		'validation.errors.query-too-deep': (_error, language) =>
			translate('app.error.too-heavy', language),
		'validation.errors.query-too-wide': (_error, language) =>
			translate('app.error.too-heavy', language),
	},
});
```

The order is exact. `refused` applies only when the error has no API code,
or a code that `isApiCode` rejects; it outranks `byCode`. Then comes the
catalogue, then the API's own message. `fieldErrors` uses the same order for
a single `extensions.field`, while the entries of `extensions.fields` go
straight to the catalogue.

`reword` words a whole family of codes once, after the text is worded, so
there is no list of codes to keep in step with the catalogue. It receives the
final text, the error, and `{ code, values, language }`: `values` are the
merged values the catalogue formats with (`extensions` and
`extensions.params`, the params winning). Return the text to show, or
`undefined` to keep it:

```ts
export const apiErrors = createApiErrors<'en' | 'fr'>({
	messages: apiMessages,
	unavailable: (language) => translate('app.error.unavailable', language),
	reword: (text, error, { code }) =>
		code.endsWith('.errors.referenced')
			? `${text} ${stillLinkedTo(error)}`
			: undefined,
});
```

`reword` sees the text `apiErrorMessage` returns for an error with a code,
whichever produced it: the catalogue, the API's own message, or `byCode`; so
`apiRefusal`, `fetcherResult`, `fetcherRefusal`, `formRefusal`, `submitForm` and a single
`extensions.field` are reworded too. It does not see `refused`'s text (an
error with no API code), `unavailable`'s (a network failure, which is no API
code), `translateCode`'s, nor the entries of `extensions.fields`, which go
straight to the catalogue.

`isApiCode` changes what counts as an API code (`<module>.errors.<slug>` by
default, the module in kebab-case or camelCase). Here only the codes of the
`todos` module are the catalogue's; any other code, even one shaped like a
catalogue code, says `refused`:

```ts
export const apiErrors = createApiErrors<'en' | 'fr'>({
	messages: apiMessages,
	unavailable: (language) => translate('app.error.unavailable', language),
	refused: (language) => translate('app.error.refused', language),
	isApiCode: (code) => code.startsWith('todos.errors.'),
});
```

`fieldErrors` gives a form its messages by input path:

```ts
import { data } from 'react-router';
import { isApiErrorLike } from '@softistx/alxia-react-router/errors';
import { apiErrors } from './api-errors';
import type { Route } from './+types/todos';

declare function createTodo(input: unknown): Promise<void>;

export async function action({ request }: Route.ActionArgs) {
	try {
		await createTodo(await request.json());
		return { ok: true };
	} catch (error) {
		const refusal = apiErrors.apiRefusal(error, 'en');
		if (!refusal || !isApiErrorLike(error)) throw error;
		return data(
			{ fieldErrors: apiErrors.fieldErrors(error, 'en') },
			{ status: refusal.status },
		);
	}
}
```

## Loaders and the error page

A loader that calls the API lets a refusal reach the error page. Throw
`routeError(error)`: an `ApiError` whose status is 401, 403, 404 or 503
becomes a route error response of that status, carrying the API's `code` and
`message` and the call's `requestId`; any other `ApiError` with a request id
becomes a 500 that carries only the id; anything else is returned as it is,
so `throw` it too.

```ts
import { routeError } from '@softistx/alxia-react-router/errors';
import type { Route } from './+types/todo';

// Your own call to the API, declared here as a stub.
declare function readTodo(id: string): Promise<{ title: string }>;

export async function loader({ params }: Route.LoaderArgs) {
	try {
		return await readTodo(params.id);
	} catch (error) {
		throw routeError(error);
	}
}
```

The root's `ErrorBoundary` words the error and shows the support reference
the user can quote, `errorRequestId(error)` (`undefined` for an error that
carries none):

```tsx
import { errorRequestId } from '@softistx/alxia-react-router/errors';
import { isRouteErrorResponse, useRouteError } from 'react-router';

export function ErrorBoundary() {
	const error = useRouteError();
	const requestId = errorRequestId(error);
	return (
		<main>
			<h1>{isRouteErrorResponse(error) ? error.status : 'Oops'}</h1>
			{requestId ? <p>Reference: {requestId}</p> : null}
		</main>
	);
}
```

A thrown `Response` of one of those statuses with an `x-request-id` header
becomes a route error too (a bare `Response` hands the browser its body
only). `routeError(error, { statuses })` changes the routed statuses (a
`ReadonlySet<number>`). The id is read from `x-request-id` (`REQUEST_ID_HEADER`,
through `requestIdOf`), the one header name the subpath knows.

An `ApiError` has a `requestId` only if the code that called the API set it
(read `requestIdOf(response)` and keep it on the error); see
[the error page shows no request id](../troubleshooting.md#the-error-page-shows-no-request-id).

## A resource route's coded refusal: `refusalResponse`

A route read by a JSON fetcher often answers a short code the component
branches on. `apiErrors.refusalResponse(error, rows, options)` maps what an
API call threw onto it:

```ts
// app/routes/todos.create.ts (`createTodo` is the app's own API call)
import { type ActionFunctionArgs, data } from 'react-router';
import { apiErrors } from '~/core/api/model/api-errors';
import { createTodo } from '~/modules/todos/server/todos.server';

export async function action({ request }: ActionFunctionArgs) {
	const form = await request.formData();
	try {
		return data({ todo: await createTodo(String(form.get('title'))) });
	} catch (error) {
		return apiErrors.refusalResponse(
			error,
			[
				['todos.errors.title-taken', 'taken', 409],
				['todos.errors.list-gone', 'gone', 404],
			],
			{ language: 'en', fallbackStatus: 502 },
		);
	}
}
```

It answers React Router's `data({ error, message }, { status })`, with `error`
typed as the rows' codes plus `'down'` and `'failed'`, and `message` worded as
`apiRefusal` words it:

| what was thrown | `error` | status |
| --- | --- | --- |
| an `ApiError` whose `code` a row names (the first such row) | the row's | the row's |
| any other `ApiError`, with or without a code | `failed` | `fallbackStatus` |
| a 503 `Response` (an API it cannot reach) | `down` | 503 |
| anything else | rethrown | |

A 401 is a refusal like another here, `failed` unless a row names its code:
redirect to sign-in before calling it if the route needs that.

## Actions

An action that calls the API answers a refusal as data, so the page stays
where it was. `apiErrors` (from [wording a refusal](#wording-a-refusal)) has
two helpers; each throws, through `routeError`, what the page cannot word (a
401, which the session code redirects first, or any failure that is not an
API refusal), for the error page.

`fetcherResult(language, about, run)` is for a fetcher's action: `{ ok: true }`
with `about` and the value `run` resolved, or `{ ok: false, error }` with
`about` and the worded message, answered with the refusal's HTTP status. An
unreachable API (a 503 `Response`) is worded too.

A module that words one of its API errors its own way passes `reword` as the
last argument: it receives the caught API error (an `ApiErrorLike`) and returns
the message to answer, or `undefined` to keep the worded one. The status stays
the refusal's. `reword` is called for the API's own refusals only: not for an
unreachable API or another failure, and not for what goes to the error page.

```ts
import { apiErrors } from './api-errors';

// Your own call to the API, declared here as a stub.
declare function renameTodo(input: unknown): Promise<{ title: string }>;

export const rename = (input: unknown) =>
	apiErrors.fetcherResult('en', { intent: 'rename' }, () => renameTodo(input), {
		reword: (error) =>
			error.code === 'todos.errors.title-taken'
				? 'Pick another title.'
				: undefined,
	});
```

```ts
import { apiErrors } from './api-errors';
import type { Route } from './+types/todos';

// Your own call to the API, declared here as a stub.
declare function renameTodo(input: unknown): Promise<{ title: string }>;

export async function action({ request }: Route.ActionArgs) {
	const input = await request.json();
	return apiErrors.fetcherResult('en', { intent: 'rename' }, () =>
		renameTodo(input),
	);
}
```

`submitForm(language, run, fieldOf)` is for a form: `{ ok: true, value }`, or
the form's `FormErrors` with the refusal's status. `fieldOf` names the form
field of an input path (`undefined` when the form does not show it): a
placed field's message goes under that field (`fieldErrors`), and any other
message, with the API's own for the code, joins the `formError`. A 404 that
names none of the form's fields (the record itself is gone) goes to the error
page.

```ts
import { apiErrors } from './api-errors';
import type { Route } from './+types/todos';

// Your own call to the API, declared here as a stub.
declare function createTodo(input: unknown): Promise<{ id: string }>;

export async function action({ request }: Route.ActionArgs) {
	const input = await request.json();
	return apiErrors.submitForm(
		'en',
		() => createTodo(input),
		(path) => (path === 'todo.title' ? 'title' : undefined),
	);
}
```

`fetcherRefusal(error, language)` is the refusal both build on, for an action
of your own: it returns `apiRefusal`'s `{ message, status }`, or throws what
the page cannot word.

```ts
import { apiErrors } from './api-errors';
import type { Route } from './+types/todos';

// Your own call to the API, declared here as a stub.
declare function archiveTodo(id: string): Promise<{ archivedAt: string }>;

export async function action({ request }: Route.ActionArgs) {
	const { id } = await request.json();
	try {
		return { ok: true as const, ...(await archiveTodo(id)) };
	} catch (error) {
		// The API's refusal: { message, status }. A 401 or any other failure throws.
		const { message, status } = apiErrors.fetcherRefusal(error, 'en');
		return Response.json({ ok: false, error: message }, { status });
	}
}
```

`apiErrors.formRefusal(error, language, fieldOf)` is `fetcherRefusal` for a dialog that
posts through a fetcher and shows field errors: it answers `{ error,
fieldErrors, status }`, each refused field under the form field `fieldOf`
names for its input path. `error` is empty when every field message found its
field; otherwise it is the refusal's message followed by the messages of the
issues that map to no field, each sentence once (the `formError` of
`submitForm`), and it is the
refusal's message alone for a refusal that names no field or an API it cannot
reach.
On the page, `useFormRefusal(fetcher.data)` (from `@softistx/alxia-react-router/fetcher`) returns the `FormErrors` of the
last answer, or `undefined` for no answer, a done step or a refusal without
`fieldErrors`.

```tsx
import { useFetcher } from 'react-router';
import { useFormRefusal } from '@softistx/alxia-react-router/fetcher';
import { apiErrors } from './api-errors';
import type { Route } from './+types/items';

// Your own call to the API, declared here as a stub.
declare function saveItem(input: unknown): Promise<void>;

export async function action({ request }: Route.ActionArgs) {
	try {
		await saveItem(Object.fromEntries(await request.formData()));
		return { ok: true as const };
	} catch (error) {
		// 'input.name' is the form's 'name' field; other paths stay in `error`.
		return apiErrors.formRefusal(error, 'en', (path) =>
			path.startsWith('input.') ? path.slice('input.'.length) : undefined,
		);
	}
}

export function ItemDialog() {
	const fetcher = useFetcher<typeof action>();
	const errors = useFormRefusal(fetcher.data);
	return (
		<fetcher.Form method="post">
			<input name="name" aria-invalid={Boolean(errors?.fieldErrors?.['name'])} />
			{errors?.fieldErrors?.['name']}
			{errors?.formError}
		</fetcher.Form>
	);
}
```

The helpers route with `routeError`'s defaults (401, 403, 404 and 503). Each
takes an optional last argument, `route?: RouteErrorOptions`, passed to
`routeError` for what it throws: `apiErrors.fetcherRefusal(error, 'en', {
statuses })`, `fetcherResult(language, about, run, { statuses, reword })` and
`submitForm(language, run, fieldOf, { statuses })`.

## Saving a section: `sectionAction`

The action half of `useSectionSave` (`@softistx/alxia-react-router/fetcher`, see the
[fetcher guide](fetcher.md#saving-a-section-or-a-row-in-place-usesectionsave-userowsave)).
`sectionAction(errors, language, intent, run, { fieldOf, isStale })` runs one
section's write and answers `{ ok: true, intent }`, or, through `data()`, the
refusal `{ ok: false, intent, stale, error, fieldErrors }` with the refusal's
status (`formRefusal` words it). A 401 and any failure that is not the API's
refusal are thrown for the error page. Both callbacks are the app's:
`fieldOf` names the form field of an input path (as in `formRefusal`) and
`isStale` says whether the failure is the API's version conflict, so the
package knows no error class or code.

```ts
import { sectionAction } from '@softistx/alxia-react-router/errors';

export async function action({ request }: Route.ActionArgs) {
	const { intent, ...input } = (await jsonActions().readJson(request)) as {
		intent: string;
	};
	return sectionAction(
		apiErrors,
		'en',
		intent,
		() => api.updateItem(input),
		{
			fieldOf: (path) =>
				path.startsWith('input.') ? path.slice('input.'.length) : undefined,
			isStale: (error) =>
				isApiErrorLike(error) &&
				error.errors.some((entry) => entry.extensions?.code?.endsWith('.stale-version')),
		},
	);
}
```

`SectionResult` is the answer's type, for a client that reads it itself.

## JSON actions and CSRF

Every action of the examples above reads JSON. That is a choice: a page of
another site can post a form, or `text/plain`, to your URL without a
preflight, and the browser sends the user's cookies with it. Taking
`application/json` alone, and only from this site, stops that before the
session cookie's `SameSite` is even consulted. `jsonActions` holds the three
helpers that do it.

```ts
// app/json.ts
import { jsonActions } from '@softistx/alxia-react-router/errors';

export const { readJson, requireJsonPost, readInput } = jsonActions();
```

`readJson(request)` answers the parsed body, or throws a response: 403
`Cross-site request refused` when the `Origin` is not this site's, or the
`Sec-Fetch-Site` is neither `same-origin` nor `none`; 415 `Expected a JSON body`
when the content type is not `application/json`; 400 `Malformed JSON body`
when the body does not parse.

```ts
import { readJson } from './json';
import type { Route } from './+types/todos';

export async function action({ request }: Route.ActionArgs) {
	const body = (await readJson(request)) as { title?: string };
	// …
}
```

The body is limited only by the server's `maxRequestBodySize` (Bun's default
is 128 MB), so an app should set it to what its largest form needs.

`readInput(request, schema)` reads the body's `input` and checks it against
a [Standard Schema](https://standardschema.dev) (Zod 4, Valibot, ArkType,
or one of your own), awaiting the check when it is async. It answers the
schema's output, typed, or throws a 400 `The form sent an input the API would
refuse`. It checks the origin the same way, since it reads through `readJson`.

```ts
import { z } from 'zod';
import { apiErrors } from './api-errors';
import { readInput } from './json';
import type { Route } from './+types/todos';

const createTodo = z.object({ title: z.string().min(1) });

// Your own call to the API, declared here as a stub.
declare function create(input: { title: string }): Promise<{ id: string }>;

export async function action({ request }: Route.ActionArgs) {
	const input = await readInput(request, createTodo);
	return apiErrors.submitForm(
		'en',
		() => create(input),
		(path) => (path === 'title' ? 'title' : undefined),
	);
}
```

The Standard Schema types are declared in `/errors` itself (a few lines,
the specification's own interface), so the subpath never imports
`@softistx/alxia`, not even a type. `@softistx/alxia`'s `StandardSchemaV1`, and every
vendor's schema, fit them as they are.

`requireJsonPost(request)` is for an action that a native form also posts to:
before the page hydrates, a click posts the form natively, and `readJson`
would answer 415. `requireJsonPost` sends that post back to its page, its
search kept (`nextOf`), which then posts JSON once hydrated.

```ts
export async function action({ request }: Route.ActionArgs) {
	requireJsonPost(request);
	const body = await readJson(request);
	// …
}
```

### The same-site guard for a native form post

`readJson` refuses another site, but only for a JSON body. A page whose forms
still post natively (a `<form method="post">` handled by `request.formData()`)
needs the same refusal without the JSON requirement: `requireSameSite`.

```ts
import { requireSameSite } from '@softistx/alxia-react-router/errors';
import type { Route } from './+types/account';

export async function action({ request }: Route.ActionArgs) {
	requireSameSite(request); // 403 before the body is read
	const form = await request.formData();
	// …
}
```

It throws the 403 `Cross-site request refused` of `readJson` for `Origin:
null` (a sandboxed or redirected context), an `Origin` that is not this
site's, and a `Sec-Fetch-Site` of `cross-site` or `same-site`. It reads
headers only, so the body is still there to read. A request with neither
`Origin` nor `Sec-Fetch-Site` goes on, as it does for `readJson`: a browser
sends at least one of them on a POST, and what sends neither is not a
browser carrying the user's cookies.

The reference origin is the request's own, so a host that serves several
tenants on several hostnames needs no setting. Behind a TLS-terminating
proxy (see [the origin behind a proxy](#the-origin-behind-a-proxy)), pass the public one, or the `jsonActions()` instance you already have:

```ts
requireSameSite(request, { origin: () => process.env.APP_ORIGIN });
requireSameSite(request, json); // the origin of jsonActions({ origin })
```

### The origin behind a proxy

A request is "this site" when its `Origin` is the origin of `request.url`.
Behind a proxy that terminates TLS that origin is the internal one, so give
`jsonActions` the public one. A getter is read at each request, and when it
answers `undefined` the request's own origin is used:

```ts
export const { readJson, requireJsonPost, readInput } = jsonActions({
	origin: () => process.env.APP_ORIGIN,
});
```

Without it, every post is refused: see
[Behind a TLS proxy every action answers 403](../troubleshooting.md#behind-a-tls-proxy-every-action-answers-403).

### Posting from the page

`useJsonFetcher<Action, Body>(key?, action?)` is a React Router fetcher that
posts its body as JSON to the page's action (or to the `action` it is given):
`post(body, to?)` sends it, `busy` is true while it is in flight, and
`fetcher` is the fetcher, whose `data` is what the action answered. `key`
shares the fetcher between the component that posts and the one that reads
the answer.

`post` resolves with that answer, a refusal included, once the fetcher is
idle again (the loaders have revalidated), so `const answer = await post(body)`
works. It resolves with `undefined` when a newer `post` replaced the call, the
component unmounted, or the action answered nothing (`null`, `undefined`, or
the very data the fetcher already held). A `submit` that throws still rejects.

`post`'s second argument is the action of one call, for a list whose rows each
post to their own record.

```tsx
// id from the row, toast from your toaster, action from the route
const { post } = useJsonFetcher<typeof action>();
const onRename = async () => {
	const answer = await post({ input: { title: 'Done' } }, `/todos/${id}`);
	if (answer && !answer.ok) toast(answer.error); // undefined: replaced, unmounted or unanswered
};
```

A page that only shows the answer reads `fetcher.data` instead, as below.

```tsx
import { useJsonFetcher } from '@softistx/alxia-react-router/errors';
import type { action } from './todos';

export function RenameTodo({ id }: { id: string }) {
	const { fetcher, post, busy } = useJsonFetcher<typeof action>();
	return (
		<>
			<button
				type="button"
				disabled={busy}
				onClick={() => post({ input: { title: 'Done' } }, `/todos/${id}`)}
			>
				Rename
			</button>
			{fetcher.data && !fetcher.data.ok ? <p>{fetcher.data.error}</p> : null}
		</>
	);
}
```

The action answers `{ ok, error }`, the shape of `fetcherResult` and `submitForm`, so `fetcher.data` is read as above.

`Body` types what `post` takes: `useJsonFetcher<typeof action, { input: { title: string } }>()`.
The hook imports `react-router` alone, so a page can import it from `/errors`.

## Calling the API from a loader

The subpath does not send the call: the headers, the caller and the API's
address are the app's. It holds what happens once a call failed.
`apiCallFailure(error, options)` returns what the loader or action should
throw, and logs it:

| the call failed with | `apiCallFailure` returns | log |
| --- | --- | --- |
| an `ApiError` (the API refused) | the same error, with `requestId` set when you pass one | a warning for a 4xx, an error for a 5xx, with the status and the API's code, or [where a refusal without one comes from](#a-refusal-without-a-code) |
| an `ApiStatusError` of 401, 403 or 404 (no GraphQL body) | a `Response` of that status and reason phrase, with an `x-request-id` header | a warning |
| an `ApiStatusError` of another status | a 503 `Response` with no body | an error |
| an `ApiUnavailableError` (`unreachable`, `timeout`, `invalid-response`) | a 503 `Response` with no body | an error with the reason |
| anything else, once `signal` is aborted | a 503 `Response` with no body | an error: `aborted` |
| anything else | the same error | none |

It recognises the client's errors by their `name`, never with `instanceof`, so
it imports nothing from `@softistx/graphql-client` and holds across two copies of
it. Pass `requestId` from the response (`requestIdOf(response)`), and the id
rides on the `ApiError` and on the `Response`, where `routeError` reads it.
`passedThrough` replaces the statuses that keep their own (401, 403 and 404),
and `log` replaces `console`. A `passedThrough` status that cannot carry a
body (204 and the like) is answered with an empty body. The log lines start
with the `api` name you pass (`<api>: <operation> …`), not
`alxia-react-router:`, because they describe your app's call, not a package
diagnostic. Nothing logged holds a header, a variable or a token. A `log` that
throws never replaces the outcome: the error or `Response` is returned as if
the line had been written.

### A refusal without a code

A refusal with no `extensions.code` is usually a fault of the schema or of a
resolver, and the status alone does not say where. The line then also names the
first error's path, list positions written `[]`, and its message only when it
is GraphQL's own schema wording, which names types and fields:

```text
my-api https://api.example.com/graphql: People answered 400 at people.nodes[].scale: Cannot return null for non-nullable field Person.scale.
my-api https://api.example.com/graphql: People answered 400: Cannot query field "scales" on type "Person".
my-api https://api.example.com/graphql: Person answered 200 at person
```

Those two messages are the only ones logged. Any other can quote what a user
typed, so the path is logged alone. A path holding anything but field names and
list positions is left out too. A refusal with a code keeps its line, and the
returned error is the same in both cases.

An app writes one `execute` that sends the call and ends in `apiCallFailure`.
The example uses `@softistx/graphql-client`; `operationName` reads a document
structurally, so `graphql` is not imported by the subpath.

```ts
import { createGraphQLClient } from '@softistx/graphql-client';
import {
	apiCallFailure,
	operationName,
	requestIdOf,
	routeError,
} from '@softistx/alxia-react-router/errors';
import type { DocumentNode } from 'graphql';

const url = 'https://api.example.com/graphql';

export async function execute(
	document: DocumentNode,
	variables: Record<string, unknown>,
	caller: { language: string; token?: string; signal?: AbortSignal },
) {
	let requestId: string | undefined;
	const client = createGraphQLClient({
		url,
		dedupe: false,
		fetch: async (request: Request) => {
			const response = await fetch(request);
			requestId = requestIdOf(response); // the client hands none back
			return response;
		},
	});
	try {
		return await client.execute(document as never, variables as never, {
			signal: caller.signal,
			headers: { 'accept-language': caller.language },
			timeout: 10_000,
		});
	} catch (error) {
		throw apiCallFailure(error, {
			api: `my-api ${url}`,
			operation: operationName(document),
			requestId,
			signal: caller.signal,
		});
	}
}

// A loader: throw routeError(error) for what execute() threw.
export async function loader() {
	try {
		return await execute(todosQuery, {}, { language: 'en' });
	} catch (error) {
		throw routeError(error);
	}
}

declare const todosQuery: DocumentNode;
```

Each log line is in the troubleshooting page:
[answered 403](../troubleshooting.md#api-operation-request-id-answered-status-code),
[answered 502 without GraphQL](../troubleshooting.md#api-operation-request-id-answered-status-without-graphql),
[unreachable, timeout, invalid-response](../troubleshooting.md#api-operation-request-id-unreachable-timeout-or-invalid-response)
and [aborted](../troubleshooting.md#api-operation-request-id-aborted).

## Keeping the catalogue fresh

The store of [the catalogue](#the-catalogue-store) is empty until something
fills it. On the server, `createErrorCatalogue` does: it reads each
language's messages from the API on first use, serves them from memory, and
checks the API's versions once per TTL, re-reading only the languages whose
version moved. It is an instance, made once in a module of the app's own, and
it imports nothing: the app's two calls to its API are options.

```ts
// app/catalogue.server.ts
import { createErrorCatalogue } from '@softistx/alxia-react-router/errors';
import { apiMessages } from './api-messages';
import { api } from './api.server';

export const catalogue = createErrorCatalogue<'en' | 'fr'>({
	messages: apiMessages,
	languages: ['en', 'fr'],
	// { version, messages: [{ code, message, params }] }
	read: (language) => api.errorCatalogue(language),
	// { en: 'v7', fr: 'v7' }: one call for every language
	versions: () => api.errorCatalogueVersions(),
	ttlMs: () => Number(process.env.CATALOGUE_TTL_MS ?? 60_000),
	// The codes the browser words itself, such as a form's checks.
	clientCodes: ['validation.errors.required', 'todos.errors.title-taken'],
});
```

`ttlMs` has no default and must be given: a number, or a getter read at each
check, so a value set at startup or changed by a test is found. A getter that
throws, or a value that is not a finite number of at least 0, is logged and
`retryMs` is used in its place (see
[`ttlMs is not a duration`](../troubleshooting.md#alxia-react-router-ttlms-is-not-a-duration-using-retryms)). `retryMs` (5000 by default) is how soon a
failed read or check is tried again, and `firstReadWaitMs` (1500 by default)
is how long a request waits for a language's first read. `log` receives the
failures (`console` by default); its lines start with `alxia-react-router:`.
`languages` may not be empty: it throws a `TypeError` otherwise.

### Awaiting it in the root's middleware

`freshAll()` makes every language ready before a loader or an action words a
refusal. It waits only for a language with no catalogue yet, and only up to
`firstReadWaitMs`; a held catalogue is served at once, and an old one is
checked in the background, so a request never waits for a check.

```ts
// app/root.tsx
import { catalogue } from './catalogue.server';

export const middleware = [
	async (_args: unknown, next: () => Promise<unknown>) => {
		await catalogue.freshAll();
		return next();
	},
];
```

A language whose first read is slow or failed is not waited for twice: the
wait is counted from when the read started, one read is in flight however many
requests ask, and a failure is retried after `retryMs`. Meanwhile the refusals
of that language read in the API's words: see
[Right after start](../troubleshooting.md#right-after-start-refusals-read-in-the-apis-words).

### Returning the browser's messages from the root's loader

The browser words a form's checks itself, so it needs the messages of the
`clientCodes`. `clientMessages()` returns them by language, leaving out a code
the catalogue does not hold; `ApiMessagesProvider` adds them to the browser's
store.

```tsx
// app/root.tsx
import { catalogue } from './catalogue.server';

export function loader() {
	return { catalogue: catalogue.clientMessages() };
}

// In the component:
// <ApiMessagesProvider messages={apiMessages} value={data.catalogue}>
```

### Warming it at startup

`warm()` reads every language without holding the boot back, so the first
request finds the messages held. It never throws: a failure is logged.

```ts
// app/server.ts
import { createServer } from '@softistx/alxia-react-router';
import { catalogue } from './catalogue.server';

catalogue.warm();

export default createServer();
```

### In a spec

`fresh(language, now)` and `freshAll(now)` take the time as an argument, in
milliseconds, so a spec moves the clock instead of sleeping: a call at
`now = ttl` starts the check, `settled()` waits for it, and `heldVersion`
says which version is held. `reset()`, `settled()`, `heldVersion()`, the `now`
parameters and the store's `clear()` are for tests. `reset()` forgets what is held and empties the
store. It is for use between tests, with nothing in flight: a read or check
still running when it is called finishes and holds its result again.

```ts
await catalogue.fresh('en', 0);
await catalogue.fresh('en', 60_000); // past the TTL: checks in the background
await catalogue.settled();
```
