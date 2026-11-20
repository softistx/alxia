# Lists whose state is the URL

A list screen of a BFF keeps its state in the address bar: `?q=ana&status=open`
for a search and filters, `?after=<cursor>` for the page. The loader reads it;
the screen changes it. `@softistx/alxia-react-router/lists` holds the three hooks every
such screen needs, and three loader helpers: `orFailed` for a failed cursor
page, `connectionPage` for numbered pages over a cursor connection and
`nodesOf` for a connection's nodes. `react` and `react-router` are its only
imports, so it adds no peer beyond those, and every hook renders on the
server.

```tsx
import {
	usePagedRows,
	useSameRouteLoading,
	useSearchChange,
} from '@softistx/alxia-react-router/lists';
```

## The loader

One loader serves the first page and the next ones. It reads the cursor and
answers `{ items, next }`, `next` being `null` on the last page:

```ts
export async function loader({ request }: Route.LoaderArgs) {
	const url = new URL(request.url);
	return {
		page: await listUsers({
			q: url.searchParams.get('q') ?? '',
			after: url.searchParams.get('after'),
		}),
	};
}
```

## `useSearchChange`

```tsx
const change = useSearchChange(); // resetKeys: ['after']

<input onChange={(event) => change({ q: event.target.value || null })} />;
<Select onChange={(status) => change({ status })} />;
```

`change(changes)` sets each parameter given a string, deletes each given
`null` or `undefined` (an empty string is a value, so it is kept as `?q=`),
and deletes `resetKeys` in the same step: a new search makes the old cursor
meaningless. It navigates with `replace: true` and `preventScrollReset: true`,
so typing does not fill the history nor jump the page. Pass
`{ resetKeys: ['after', 'page'] }` to drop more.

`change` also takes a whole `URLSearchParams`, which replaces the search, or an
updater `(prev) => URLSearchParams`, for a filter bar or a server table that
hands back its next parameters. Both navigate exactly as the record form does
(`replace: true`, `preventScrollReset: true`), and since they are the whole
search, `resetKeys` does not apply to them: drop the cursor yourself if the
new search needs it gone.

```tsx
<Table onParamsChange={(next: URLSearchParams) => change(next)} />;
change((prev) => new URLSearchParams([...prev].filter(([key]) => key !== 'status')));
```

## `useSameRouteLoading`

```tsx
const reloading = useSameRouteLoading();
return reloading ? <Skeleton /> : <Table rows={rows} />;
```

`true` while a navigation is loading **and** its pathname is the page's own: a
new search of this list. A click on a link to another page stays `false`, so
the list does not flash a skeleton on the way out.

## `usePagedRows`

```tsx
const { rows, next, loading, error, loadMore } = usePagedRows(
	loaderData.page,
	(page) => page.items,
);

<Button disabled={!next || loading} onClick={loadMore}>
	{error ? 'Retry' : 'Load more'}
</Button>;
```

| option | default | |
| --- | --- | --- |
| `cursorParam` | `'after'` | the search parameter carrying the cursor |
| `nextOf` | `page.next` | the cursor after a page, `null` at the end |

- `loadMore()` asks the **same route** for `?<cursorParam>=<next>`, keeping the
  rest of the search, through `useFetcher`: the address bar and the page's
  data do not change. It does nothing at the end or while a page is on its way.
- `rows` is the first page's rows followed by every page loaded after it.
- **It starts over** when `firstPage` is another object, which is what the
  loader gives after a new search or a revalidation. The new first page's rows
  are the ones rendered, with no frame of stale rows, and a page still on its
  way for the old search is dropped.
- **A failure keeps the rows.** When the route answers something that is not a
  page (`null`, or `data({ message }, { status: 503 })`), `error` is `true` and
  `next` is unchanged, so the same button retries. The next `loadMore` clears
  it. Fetcher data that is not a page (no rows, or a `next` that is neither a string nor `null`) sets `error`, like a failed page.

### Another cursor parameter

```ts
// the loader answers { items, cursor } for ?q=&page=<cursor>
const { rows, next, loadMore } = usePagedRows(
	loaderData.page,
	(page) => page.items,
	{ cursorParam: 'page', nextOf: (page) => page.cursor },
);
const change = useSearchChange({ resetKeys: ['page'] });
```

`cursorParam` and `useSearchChange`'s `resetKeys` must name the same
parameter: with the defaults both are `after` (`DEFAULT_CURSOR_PARAM`), and
with another one a search that keeps the old cursor shows the wrong page.

A loader that **throws** on a cursor request is not an `error` here: React
Router sends a fetcher's thrown error to the route's `ErrorBoundary`. To offer
a retry instead, wrap the read in `orFailed(after, run)`: it answers
`FAILED` (`{ failed: true }`, a value that is not a page) for a request that
has the cursor, rethrows when there is none and rethrows a 3xx `Response`.

```ts
import { orFailed } from '@softistx/alxia-react-router/lists';

export function loader({ request }: Route.LoaderArgs) {
	const url = new URL(request.url);
	return orFailed(url.searchParams.get('after'), async () => ({
		page: await listUsers({
			q: url.searchParams.get('q') ?? '',
			after: url.searchParams.get('after'),
		}),
	}));
}
```

`isFailedPage(loaderData)` narrows the answer when a component reads it.

## Numbered pages over a cursor connection: `connectionPage`

A table with numbered pages (`?page=3`) over a GraphQL connection paged by
cursor (`first`/`after`, `pageInfo.endCursor`, `totalCount`) has no cursor for
page 3: the loader must walk the cursors of pages 1 and 2 itself, keep `first`
under the API's cap, and fall back to the last page when the address asks for
one past it. `connectionPage(wanted, pageSize, fetchPage, options?)` does that
walk on the server:

```ts
import { connectionPage } from '@softistx/alxia-react-router/lists';

export async function loader({ request }: Route.LoaderArgs) {
	const asked = Number(new URL(request.url).searchParams.get('page') ?? 1);
	const wanted = Number.isInteger(asked) && asked >= 1 ? asked : 1;
	const { rows, total, page, pageCount } = await connectionPage(
		wanted,
		20,
		async (first, after) => {
			const { users } = await api.users({ first, after });
			return { rows: users.nodes, connection: users };
		},
		{ maxFirst: 100 },
	);
	return { users: rows, total, page, pageCount };
}
```

- `fetchPage(first, after)` reads at most `first` rows after the cursor
  `after` (`null` for the start) and answers `{ rows, connection }`, where
  `connection` carries `totalCount` and `pageInfo: { hasNextPage, endCursor }`.
- It is called from the start, following `endCursor`, until the wanted page is
  filled or the connection ends. No call asks more than `maxFirst` rows
  (default `100`, `DEFAULT_MAX_FIRST`): page 7 of 50 rows asks `100, 100, 100, 50`.
- The answer is `{ rows, total, page, pageCount, skip }`: `rows` holds the
  served page's rows alone (at most `pageSize`, the earlier pages are
  dropped), `total` the last `totalCount`, `pageCount` is
  `ceil(total / pageSize)` and at least `1`, `skip` is `(page - 1) * pageSize`.
- **A page past the last** gives the last page (`page` is then smaller than
  `wanted`), from the rows already read: no second walk. An empty connection
  is page 1 of 1 with no rows. Redirect to `?page=<page>` when the address
  should say so.
- The walk stops when `hasNextPage` is false, when `endCursor` is missing or
  repeats, or when a call answers no rows, so a connection that misreports
  itself cannot loop. A walk that stopped before the wanted page was filled
  has read every row there is: `pageCount` (and the clamp to the last page)
  then counts those rows, whatever `totalCount` claimed, and `total` falls
  back to them when `totalCount` is not a number.
- `wanted`, `pageSize` and `maxFirst` must be integers of at least 1, or it
  throws a `RangeError`: validate `?page=` before calling it, as above.
  `fetchPage`'s errors pass through.

Each request walks from the start, so page `n` costs about
`n * pageSize / maxFirst` calls. Keep it for tables a person pages through;
a long list reads better with `usePagedRows` and a cursor in the address.

## A connection's nodes: `nodesOf`

A GraphQL connection in the Relay shape (`edges { node }`) is unwrapped the
same way in every loader. `nodesOf(connection)` gives its nodes, in the
connection's order, as a new array:

```ts
import { nodesOf } from '@softistx/alxia-react-router/lists';

export async function loader() {
	const { items } = await api.items({ first: 50 });
	// items: { edges: { node: Item }[] } | null
	return { items: nodesOf(items) }; // Item[]
}
```

- A `null` or `undefined` connection, a refused or missing read, gives `[]`,
  and so do a `null` or missing `edges` and an empty one.
- A `null` edge or a `null` node, which the Relay specification allows when a
  node failed to resolve, is skipped: the array holds nodes alone, and its
  type is the node type without `null`.
- The node type is inferred from the connection (`EdgesConnection<Node>` is
  the shape it reads), so a generated query type needs no annotation.
- A connection that also selects `nodes` needs no helper: read
  `connection?.nodes ?? []`.
