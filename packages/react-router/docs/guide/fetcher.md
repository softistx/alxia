# A fetcher's fresh answer

A page that posts JSON through a keyed fetcher (`useJsonFetcher('save')`) often
reacts to each answer once: a toast, a form error. A keyed fetcher outlives its
component, so its data from an earlier visit is still there when the component
mounts again, and a plain `useEffect` on `fetcher.data` reacts to it as if it
were new. `@softistx/alxia-react-router/fetcher` holds the hook that tells them apart
(`useFetcherAnswer`, which reads the fetcher structurally) and the one that
loads a resource route for what the user types (`useDebouncedFetcher`, below),
and the ones that read data again while the page is visible
(`useVisibleInterval`, `useVisibleRevalidation`, `useRevalidateOnFocus`, below). `react` is its only
import, plus `react-router` for the hooks that use a fetcher or the
revalidator, and all render on the server.

```tsx
import { useJsonFetcher } from '@softistx/alxia-react-router/errors';
import { useFetcherAnswer } from '@softistx/alxia-react-router/fetcher';

export function SaveForm() {
	const { fetcher, post } = useJsonFetcher<typeof action>('save');
	const answer = useFetcherAnswer(fetcher, (result) => toast(result.message));
	return (
		<>
			<button onClick={() => post({ name: 'Ana' })}>Save</button>
			{answer ? <p>{answer.message}</p> : null}
		</>
	);
}
```

## `useFetcherAnswer(fetcher, onAnswer?)`

- `onAnswer` is called once for each answer that arrives while
  `fetcher.state` is `'idle'` and is another object than the last one seen.
- The data the fetcher holds when the component mounts counts as seen, so
  remounting does not replay it.
- The handler is kept in a ref: a new function each render never fires it
  again, and it always runs the latest one.
- It returns the latest answer handed over (`undefined` until one arrives),
  typed as the action's data, for a screen that reads it as well.
- The comparison is by identity: two answers equal in value but returned as
  two objects are two answers, and so is a reloading `fetcher.load`, which
  hands a new object each time. An answer that comes back as the object seen
  before (A, B, then A again) is a new answer once B was seen.

## A write is done: `useFetcherDone(fetcher, isDone, onDone)`

A fetcher keeps its last data, so a dialog or section that opens again would
react a second time to a success it already handled. `useFetcherDone` calls
`onDone()` once for each new answer that `isDone(data)` accepts, when
`fetcher.state` is `'idle'`.

```tsx
import { useJsonFetcher } from '@softistx/alxia-react-router/errors';
import { useFetcherDone } from '@softistx/alxia-react-router/fetcher';

const { fetcher } = useJsonFetcher<typeof action>('rename');
useFetcherDone(fetcher, (result) => result.ok, () => setOpen(false));
```

- The data the fetcher holds at mount counts as handled: reopening the dialog
  does not close it again.
- Each answer is handled once. An answer `isDone` refuses (a validation error)
  is not replayed later; the next accepted answer fires.
- `isDone` and `onDone` are kept in refs, so a new function each render never
  fires it, and the latest ones run.
- Comparison is by identity, as in `useFetcherAnswer`; use that hook when the
  answer itself is needed.

## One submission's answer as a Promise: `useFetcherPromise(fetcher, options?)`

When the answer alone is needed, `useJsonFetcher`'s own `post` already
resolves with it, a refusal included, once the fetcher is idle again:

```tsx
// id from the row, toast from your toaster, action from the route
const { post } = useJsonFetcher<typeof action>('delete');
const onDelete = async () => {
	const answer = await post({ intent: 'delete', id }); // undefined: replaced, unmounted or unanswered
	if (answer && !answer.ok) toast(answer.error);
};
```

Since 0.87.0 `post` resolves to `Answer | undefined`, not `void`. A handler
typed `() => void | Promise<void>` that returns `post(...)` (a confirm
dialog's `onConfirm={() => post(...)}`) no longer typechecks. To ignore the
answer, discard it with `void`:

```tsx
<ConfirmDialog onConfirm={() => { void post({ intent: 'delete', id }); }} />
```

`async () => { await post(...); }` also typechecks, but it keeps the dialog
open until the answer arrives, so focus returns later than with `void post(...)`:
use it only when that is wanted.

A confirm dialog whose `onConfirm` returns a Promise stays open, and shows the
error, while the Promise rejects. `useFetcherPromise` ties a submission to the
fetcher's next new answer, on top of `useFetcherAnswer`, so the app keeps no
ref of resolve and reject.

```tsx
import { useJsonFetcher } from '@softistx/alxia-react-router/errors';
import { useFetcherPromise } from '@softistx/alxia-react-router/fetcher';

const { fetcher, post } = useJsonFetcher<typeof action>('delete');
const run = useFetcherPromise(fetcher, {
	refusal: (result) => (result.ok ? undefined : result.error),
});
// a confirm dialog that stays open, and shows the error, while this rejects
const onConfirm = () => run(() => post({ intent: 'delete', id }));
```

- `run(submit)` calls `submit` and returns a Promise. It resolves with the
  next new answer, or rejects when `options.refusal(answer)` returns a
  message (an `Error` with that message) or an `Error` (thrown as it is).
  Without `refusal` every answer resolves. `run` is the same function on every
  render.
- An answer the fetcher already held when `run` was called never settles the
  Promise, nor does the data present at mount; only an answer that arrives
  after the call, once the fetcher is idle, does
  (or earlier with [`settleOn: 'answer'`](#a-caller-the-reload-removes-settleon)).
- **A second `run` while one is pending replaces it**: the older Promise
  rejects with a `FetcherPromiseAborted` (`reason: 'superseded'`) and the newer
  one gets the answer. The fetcher itself still sends both submissions (React
  Router answers the last), so disable the button while the dialog works if
  the first must not be sent.
- **An unmount rejects the pending Promise** with a `FetcherPromiseAborted`
  (`reason: 'unmounted'`), so nothing waits forever; the caller (the dialog)
  is usually gone and ignores it. Check `error instanceof FetcherPromiseAborted`
  to tell it from a refusal.
- **A submission that ends without a new answer rejects the Promise** with a
  `FetcherPromiseNoAnswer`: the fetcher was busy and is idle again, but the
  action answered `null`, `undefined` or the very data it already held, so
  nothing would ever settle the call. Check
  `error instanceof FetcherPromiseNoAnswer` to tell it from a refusal; an
  action meant to answer nothing should be awaited on `fetcher.state`
  instead.
- Catch every Promise `run` returns: an abort or a missing answer rejects it,
  and one nobody handles is an unhandled rejection. Where the caller does not
  await it:
  `run(...).catch((e) => { if (!(e instanceof FetcherPromiseAborted || e instanceof FetcherPromiseNoAnswer)) throw e; })`.
  The example assumes `fetcherResult`'s shape, `{ ok: false, error: string }`.
- A `refusal` that throws rejects the Promise with what it threw.
- A `submit` that throws, or returns a Promise that rejects, rejects the
  Promise with that error.

> `useJsonFetcher`'s `post` wraps this: it resolves with the answer and turns
> these two rejections into `undefined`. Use `run` when a refusal must reject.

### A caller the reload removes: `settleOn`

By default the Promise settles once the fetcher is idle, so after the loaders
have revalidated. A component that the reload removes (the row that deleted
itself) unmounts first, and its Promise rejects `'unmounted'` although the
action succeeded. `settleOn: 'answer'` settles on the action's answer, while
the fetcher is still `loading`:

```ts
const run = useFetcherPromise(fetcher, {
	settleOn: 'answer',
	refusal: (result) => (result.ok ? undefined : result.error),
});
await run(() => post({ intent: 'delete', id }));
toast('Deleted'); // the row may still be on screen: the reload is under way
```

The page may still show the old data when the Promise resolves. An unmount
before the action has answered still rejects `'unmounted'`.

It is not a guarantee. When the loaders resolve within microtasks (a
`clientLoader` answering from a cache), the reload can remove the row before
the answer reaches it, and the Promise still rejects `'unmounted'`.

## An action's answer as an auth form's refusal: `authRefusal(answer, fields)`

An auth form (sign in, sign up, a new password) takes an `onSubmit` that
returns a refusal, `{ form, retryAfter, <field> }`, or nothing when the form is
accepted. A route action answers `{ sent, formError, retryAfter, fieldErrors }`.
`authRefusal` is the mapping between the two, so no app writes its own copy.

```tsx
import { authRefusal } from '@softistx/alxia-react-router/fetcher';

const onSubmit = async (values: { email: string; password: string }) => {
	const answer = await run(() =>
		submit(values, { method: 'post', encType: 'application/json' }),
	);
	return authRefusal(answer, ['email', 'password']);
};
```

- It returns `undefined` when `answer.sent` is true, so the form is accepted.
- Otherwise it returns `form` (from `formError`), `retryAfter`, and for each
  name in `fields` the matching `fieldErrors` entry. The result is typed with
  those names (`refusal.email`).
- When `retryAfter` is set, `form` is left out: material's auth forms treat
  `form` as the reason and add their own live "Try again in {time}.", so
  carrying the action's `formError` too would say the wait twice, with two
  different values. A refusal without a wait keeps `form`.
- A field error whose name is not in `fields` is left out: list every field
  the form shows.
- An answer with no `sent` and no message is still a refusal (all keys
  `undefined`); it is not read as a success.
- For the `FormErrors` of a section form use `useFormRefusal`; `authRefusal` is for the auth forms' `{ form, retryAfter, <field> }`.
- It is a plain function with no React import, usable on the server too.

## Typeahead: `useDebouncedFetcher(value, to, options?)`

A search box, a suggestion list or a preview loads a resource route for what
the user types. The pattern is always the same: wait for a pause after the last
keystroke, ask from a minimum length, never act on an answer for older words,
keep the previous answer on screen while the next one loads, offer a retry.

```tsx
import { useDebouncedFetcher } from '@softistx/alxia-react-router/fetcher';

type SuggestAnswer = { items: string[] } | { failed: true };

export function Suggestions({ typed }: { typed: string }) {
	const { data, stale, state, retry } = useDebouncedFetcher<SuggestAnswer>(
		typed,
		(q) => `/suggest?${new URLSearchParams({ q })}`,
		{ minLength: 2, delayMs: 250, keep: (answer) => !('failed' in answer) },
	);
	if (state === 'idle') return null;
	return (
		<div aria-busy={state !== 'done'} style={{ opacity: stale ? 0.5 : 1 }}>
			{data && 'items' in data ? <List items={data.items} /> : <Spinner />}
			{data && 'failed' in data ? <button onClick={retry}>Try again</button> : null}
		</div>
	);
}
```

- `value` is the text typed; it is trimmed, and nothing is asked below
  `minLength` (default 1). `to` is the route's URL, or a function of the
  trimmed value that builds it (a plain string is loaded as it is, the value
  only triggering it).
- After `delayMs` (default 250) without a change, one `fetcher.load` is made;
  a newer load cancels the previous one.
- `data` is the route's answer for the value as it stands. While a newer value
  waits or loads it is the previous answer and `stale` is `true`; an answer
  for an older value is never returned as current. It is `undefined` before
  the first answer and again once the hook is `idle`.
- `state` is `'idle'` (disabled or too short), `'waiting'` (the pause is
  running), `'loading'` or `'done'`.
- `retry()` asks again for the value as it stands, without the pause; it is
  the same function on every render. The route answers `{ failed: true }` on a
  failure (for example with `orFailed` from `/lists`) rather than throwing,
  which is what gives the retry button something to show (see
  [troubleshooting](../troubleshooting.md)).
- `keep(answer)` (default: keep all) decides which answers may stay as the
  stale `data` while the next value waits or loads; refuse the failed ones so
  a failure is shown once, as the current answer, never dimmed as a previous
  one. After a refused answer, the stale data is the last *kept* answer, not
  the refused one.
- A refusal the route answers as data (`{ failed: true }`) is `data` like any
  answer. A route that throws goes to the route's error boundary, as with any
  fetcher.
- `enabled: false` asks nothing and forgets the previous answer (a closed
  dialog); `key` shares the fetcher with another component.

## Fresh data while the page is visible: `useVisibleInterval(callback, ms, options?)`

A screen with no real-time channel reads its data again on a timer. The timer
should run only while the user can see the page, and a page that was hidden
for a while should not show old data when it comes back.

```tsx
import { useFetcher } from 'react-router';
import {
	useVisibleInterval,
	useVisibleRevalidation,
} from '@softistx/alxia-react-router/fetcher';

export function Board({ menuOpen }: { menuOpen: boolean }) {
	// the route's loaders, every minute, never while a menu is open
	useVisibleRevalidation(60_000, { enabled: !menuOpen });

	// any callback, here a fetcher's load, every five minutes
	const counts = useFetcher<Counts>();
	useVisibleInterval(() => void counts.load('/counts'), 300_000);
	return <Tiles counts={counts.data} />;
}
```

- The callback runs every `ms` while `document.visibilityState` is
  `'visible'`. A tick that fires while the page is hidden is skipped.
- When a hidden page becomes visible and at least `ms` has passed since the
  last run, the callback runs at once (`runOnVisible`, default `true`; pass
  `false` to wait for the next tick). A page that comes back sooner waits for
  the tick.
- `enabled: false` stops the timer and removes the listener; `true` again
  starts a fresh interval.
- The callback is read from a ref: a new function each render does not
  restart the timer, and the latest one runs. It decides whether to skip a
  read already in flight (`fetcher.state`); `useVisibleRevalidation` does so
  for `useRevalidator`.
- The timer and the listener are cleared on unmount. On the server nothing
  starts, since effects do not run there.
- Changing `ms` restarts the interval. `ms` must be positive.

## Fresh data on return: `useRevalidateOnFocus(options?)`

A page whose figures should be fresh when the user comes back to the tab, with
no polling, revalidates its route's loaders on the return.

```tsx
import { useRevalidateOnFocus } from '@softistx/alxia-react-router/fetcher';

export function Dashboard({ saving }: { saving: boolean }) {
	// once when the user returns after 30 s or more, never while saving
	useRevalidateOnFocus({ minHiddenMs: 30_000, enabled: !saving });
	return <Figures />;
}
```

- The page counts as left when `document.visibilityState` becomes `'hidden'`
  or the window loses focus (`blur`). It counts as back on `visibilitychange`
  to visible or on `focus`.
- A return after at least `minHiddenMs` (default `30_000`) calls
  `useRevalidator().revalidate()` once; a quicker return does nothing. The
  visibility and focus events of one return revalidate once, not twice.
- A revalidation already in flight is not doubled.
- `enabled: false` removes the listeners; `true` again starts listening
  afresh. They are also removed on unmount. No timer runs; use
  `useVisibleRevalidation` to poll while the page is visible.
- On the server nothing starts, since effects do not run there.

## Saving a section or a row in place: `useSectionSave`, `useRowSave`

A record page that opens read-only and is edited section by section (a card
with its own Edit, a row of a list) posts one section's values to the route's
own action and handles the same answers every time: a field's refusal under
the field, a stale version kept open with a reload, a save that went through
resetting the form from the record the page now reads. The pair is
`sectionAction` on the server (`@softistx/alxia-react-router/errors`, see the
[errors guide](errors.md#saving-a-section-sectionaction)) and `useSectionSave`
on the client.

The hooks are headless: they return data, and the app draws it. `notice` is
`{ kind: 'stale', reload }` or `{ kind: 'error', message }` for the app's own
alert (or `@softistx/material`'s `StaleNotice`), so the package carries no
words and no component. The form is any object with `handleSubmit`, `reset`,
`setError` and `setFocus` (React Hook Form's `useForm()` result fits; the object must be stable across renders, as it is).

```tsx
import { useSectionSave } from '@softistx/alxia-react-router/fetcher';
import { useForm } from 'react-hook-form';

export function IdentityCard({ record, onClose }: Props) {
	const form = useForm({ defaultValues: record });
	const { onSubmit, busy, notice, onCancel } = useSectionSave({
		form,
		intent: 'update-identity', // posted as `intent`; tells this section's answer from another's
		toInput: (values) =>
			sameAs(values, record) ? null : { ...values, version: record.version },
		record, // the form values as the page reads them now
		onSaved: onClose, // after the form was reset
	});
	return (
		<form onSubmit={onSubmit}>
			{notice?.kind === 'stale' ? (
				<p role="alert">
					Someone changed this record. <button type="button" onClick={notice.reload}>Reload</button>
				</p>
			) : null}
			{notice?.kind === 'error' ? <p role="alert">{notice.message}</p> : null}
			<input {...form.register('name')} />
			<button type="submit" disabled={busy}>Save</button>
			<button type="button" onClick={() => { onCancel(); onClose(); }}>Cancel</button>
		</form>
	);
}
```

- The values are posted as JSON `{ intent, ...toInput(values) }` through
  `useJsonFetcher`; the route's action reads them with `readJson` and answers
  `sectionAction`.
- `toInput` returns `null` when nothing changed: nothing is posted, the form
  goes back to `record` and `onSaved` runs.
- A fetcher answer with another `intent` is ignored, so two sections of one
  page never read each other's refusals.
- A refusal's `fieldErrors` are set on the form (`type: 'server'`) and the
  first refused field, in page order, is focused (`focusOf(name)` maps a name
  that is no field itself to the one to focus). The form's own message is set
  on `root.server`.
- A stale answer is `notice.kind === 'stale'`, the edit kept open. `reload()`
  revalidates the page, then refills the form from the record read again and
  calls `onRefilled`.
- A save that went through resets the form with `record` once the loaders ran
  again, then calls `onSaved`.
- `onCancel()` puts the form back on `record` and drops the shown refusal.

`useRowSave` is the same for one row of a list, with the row's version kept
from the moment it opened: a page read again meanwhile never turns a stale
save into a fresh one.

```tsx
import { useRowSave } from '@softistx/alxia-react-router/fetcher';

const { onSubmit, busy, notice, onCancel } = useRowSave({
	form,
	editing, // whether the row is open
	intent: 'update',
	record: row, // the row's form values as the page reads them
	version: row.version, // and its version
	toRequest: (values, openedOn) => ({ id: row.id, input: values, version: openedOn }),
	onSaved: closeRow,
});
```
