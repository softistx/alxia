# A fetcher's fresh answer

A page that posts JSON through a keyed fetcher (`useJsonFetcher('save')`) often
reacts to each answer once: a toast, a form error. A keyed fetcher outlives its
component, so its data from an earlier visit is still there when the component
mounts again, and a plain `useEffect` on `fetcher.data` reacts to it as if it
were new. `@alxia/react-router/fetcher` holds the hook that tells them apart
(`useFetcherAnswer`, which reads the fetcher structurally) and the one that
loads a resource route for what the user types (`useDebouncedFetcher`, below),
and the ones that read data again while the page is visible
(`useVisibleInterval`, `useVisibleRevalidation`, `useRevalidateOnFocus`, below). `react` is its only
import, plus `react-router` for the hooks that use a fetcher or the
revalidator, and all render on the server.

```tsx
import { useJsonFetcher } from '@alxia/react-router/errors';
import { useFetcherAnswer } from '@alxia/react-router/fetcher';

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

## One submission's answer as a Promise: `useFetcherPromise(fetcher, options?)`

A confirm dialog whose `onConfirm` returns a Promise stays open, and shows the
error, while the Promise rejects. `useFetcherPromise` ties a submission to the
fetcher's next new answer, on top of `useFetcherAnswer`, so the app keeps no
ref of resolve and reject.

```tsx
import { useJsonFetcher } from '@alxia/react-router/errors';
import { useFetcherPromise } from '@alxia/react-router/fetcher';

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
  after the call, once the fetcher is idle, does.
- **A second `run` while one is pending replaces it**: the older Promise
  rejects with a `FetcherPromiseAborted` (`reason: 'superseded'`) and the newer
  one gets the answer. The fetcher itself still sends both submissions (React
  Router answers the last), so disable the button while the dialog works if
  the first must not be sent.
- **An unmount rejects the pending Promise** with a `FetcherPromiseAborted`
  (`reason: 'unmounted'`), so nothing waits forever; the caller (the dialog)
  is usually gone and ignores it. Check `error instanceof FetcherPromiseAborted`
  to tell it from a refusal.
- Catch every Promise `run` returns: an abort rejects it, and one nobody
  handles is an unhandled rejection. Where the caller does not await it:
  `run(...).catch((e) => { if (!(e instanceof FetcherPromiseAborted)) throw e; })`.
  The example assumes `fetcherResult`'s shape, `{ ok: false, error: string }`.
- A `refusal` that throws rejects the Promise with what it threw.
- A `submit` that throws, or returns a Promise that rejects, rejects the
  Promise with that error.

## Typeahead: `useDebouncedFetcher(value, to, options?)`

A search box, a suggestion list or a preview loads a resource route for what
the user types. The pattern is always the same: wait for a pause after the last
keystroke, ask from a minimum length, never act on an answer for older words,
keep the previous answer on screen while the next one loads, offer a retry.

```tsx
import { useDebouncedFetcher } from '@alxia/react-router/fetcher';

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
} from '@alxia/react-router/fetcher';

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
import { useRevalidateOnFocus } from '@alxia/react-router/fetcher';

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
