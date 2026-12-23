# Subscriptions for a BFF

This page is for a React Router app that is the backend of its own pages (a
BFF) and wants to show a GraphQL subscription in the browser: a room's
events, a chat, a live counter. The browser must not hold the API's token and
must not be able to send the API a document of its own, so the app exposes
**one resource route** that checks the user's session, looks the operation up
in a list the server holds, and relays the API's server-sent events.

`@softistx/alxia-react-router/subscription` is that route. It imports nothing (web APIs only), so it adds no peer. Its browser side, `useLiveSubscription`, is [further down](#keep-it-alive-in-the-page).

## Expose a subscription

`allow` maps each operation name to the **document the server sends for it**.
Build the map from your codegen's documents, so the text is the one your
client was generated from:

```ts
// app/routes/events.ts: a resource route, served at /events
import { alxiaOf } from '@softistx/alxia-react-router';
import {
	createSubscriptionProxy,
	type SubscriptionArgs,
} from '@softistx/alxia-react-router/subscription';
import { print } from 'graphql';
import type { RouterContextProvider } from 'react-router';
import { ChatMessagesDocument, RoomEventsDocument } from '../generated/graphql';
import { cookies } from '../session.server';

const events = createSubscriptionProxy({
	endpoint: 'https://api.example.com/graphql',
	allow: {
		RoomEvents: print(RoomEventsDocument), // a TypedDocumentNode
		ChatMessages: print(ChatMessagesDocument),
		// or the document string codegen exports, or a literal
	},
	getToken: (request) => cookies.token(request),
	headers: (
		request,
		{ context }: SubscriptionArgs<Readonly<RouterContextProvider>>,
	) => ({
		'x-client-name': 'my-bff',
		'x-proxy-secret': process.env.PROXY_SECRET,
		// the trusted client address (behind `proxy: trustProxy(...)`), not the browser's own header; null leaves it out
		'x-forwarded-for': context ? alxiaOf(context).ip : null,
		'accept-language': request.headers.get('accept-language'),
	}),});

export const loader = events.loader; // GET: operationName and variables in the query string
export const action = events.action; // POST: the same in a JSON body
```

```ts
// app/routes.ts
import { route, type RouteConfig } from '@react-router/dev/routes';

export default [route('events', 'routes/events.ts')] satisfies RouteConfig;
```

The browser talks to `/events` with a client that speaks GraphQL over SSE in
its distinct connections mode, such as `graphql-sse`. It names the operation
and sends its variables; the `query` it sends, as `graphql-sse` always does,
is **ignored**:

```ts
import { createClient } from 'graphql-sse';

const client = createClient({ url: '/events', singleConnection: false });

const dispose = client.subscribe(
	{
		query: 'subscription RoomEvents($id: ID!) { roomEvents(id: $id) { id kind } }',
		operationName: 'RoomEvents',
		variables: { id: roomId },
	},
	{ next: show, error: report, complete: () => {} },
);
```

`graphql-sse` sends a POST by default and a GET for `method: 'GET'`; both
work, each through the matching export.

## What the proxy does

| Step | Rule |
| --- | --- |
| Same site | Both methods run the rule of `jsonActions`: an `Origin` that is not the app's own, or a `Sec-Fetch-Site` other than `same-origin` or `none`, is a **403** (`origin` sets the app's origin; the request's own by default). It reads headers only. A POST must be `application/json`, else **415**. |
| Session | `getToken(request)` gives the token, read on the server from the HttpOnly cookie. Empty, `null`, `undefined` or a token holding a line break is a **401**; nothing goes upstream. |
| Request | The client's `operationName` and `variables` are read. A body that cannot be read (the client left) is a **400**; a body past 64 KiB (`Content-Length` first, then the bytes read), a query string past 16 KiB or `variables` past 16 KiB is a **400**, as is malformed input. Its `query` and `extensions` are ignored. |
| Allow-list | Each document of `allow` must define `subscription <key>` and no other operation (fragments are fine), or `createSubscriptionProxy` throws a `TypeError` when it is created. `operationName` must be a key of `allow`, else **403**. The proxy sends **its own document** for it, with the client's variables: no document, fragment, extension or persisted id of the client's reaches the API. |
| Upstream request | A `POST` to `endpoint` with `Accept: text/event-stream`, `Authorization: Bearer <token>` and your `headers`. The browser's own headers and cookies are never forwarded. A header name or value no header can hold (a line break) is a worded **500**. |
| Relay | Whole events are relayed in order, as the client takes them: a slow client holds the upstream back instead of growing a buffer, and a heartbeat is skipped while one is waiting. A heartbeat comment (`:`) goes out every `heartbeatMs` (15000 by default, `0` turns it off), never inside an event. An event of more than 1 MiB with no end cuts the stream with an `UPSTREAM_ERROR`. |
| End | The upstream's `complete`, or the end of its stream, closes the client's stream. A stream that breaks sends a `next` with an `UPSTREAM_ERROR` and a `complete`. |
| Abort | When the browser closes the request, the upstream request is aborted: no subscription is left running. A request that is already aborted never starts one. |
| Rate limit | An upstream **429** is passed through with `Retry-After` and `retryAfter` in the body (`{ "retryAfter": 12, "errors": [{ "extensions": { "code": "RATE_LIMITED", "retryAfter": 12 } }] }`), read from the upstream's header or body. The proxy never retries. |
| Issuer down | `getToken` that throws a transient `OidcError` (the session's token cannot be refreshed for now) is a **503** (`UNAVAILABLE`), so the browser retries and nobody is signed out. |
| Other failures | An upstream 5xx, an unreachable API or an answer that is not an event stream is a **502** (`UPSTREAM_ERROR`); an upstream 4xx such as a 401 passes through. |

The stream is answered with `Content-Type: text/event-stream`,
`Cache-Control: no-store, no-transform` and `X-Accel-Buffering: no`, so no
adapter or reverse proxy needs to buffer it.

## Options

| Option | |
| --- | --- |
| `endpoint` | the API's GraphQL URL (required) |
| `allow` | operation name to the document sent upstream (required); each document must define `subscription <name>`, that operation alone, checked when the proxy is created |
| `getToken(request)` | the session's token, sync or async (required) |
| `headers` | a record, `Headers`, or `(request, args) => record`, sync or async; `args` is what React Router gave the route (`request`, `context`, `params`), so a header can come from the app's context; a `null` or `undefined` value is left out. A `(request) => record` function keeps working |
| `origin` | the app's origin for the same-site check, a string or a getter; the request's own by default |
| `heartbeatMs` | 15000 |
| `fetch` | the `fetch` used upstream (the global one); useful in specs |

## Keep the stream alive

Bun closes a connection that has been idle for `idleTimeout` seconds, 10 by
default, which is shorter than the proxy's 15 second heartbeat (`heartbeatMs`)
and than the API's own 12 second ping. Left alone, an idle subscription is
reset at about 8 to 10 seconds, before the first heartbeat. Set `idleTimeout`
above both in the server's `listen` options:

```ts
// app/server.ts
export default createServer({
	listen: { idleTimeout: 30 }, // seconds
});
```

The same goes for the API's server (`app.listen({ idleTimeout: 30 })` with
`@softistx/alxia-graphql`), and for a proxy's read timeout, which must be longer than
`heartbeatMs` too. Calling `server.timeout(request, 0)` from a resolver does
not lift it for the stream. Behind nginx, keep `proxy_buffering off` for the
route (the `X-Accel-Buffering: no` header does it per response).

## Cross-site requests

Both methods refuse a request from another site (the rule above), and the
session cookie should stay `SameSite=Lax` (`sessionCookies` does it). The
allow-list is what the browser may start; because the documents are the
server's, it cannot start anything else, a mutation included. The route does
not stop a signed-in user from starting an allowed subscription as often as
they like: rate-limit it (`@softistx/alxia-rate-limit`) if the API does not.

## Keep it alive in the page

`@softistx/alxia-react-router/subscription/react` is the browser side of the route
above. `useLiveSubscription(document, variables, options)` wraps
`useSubscription` of `@softistx/graphql-client/react` (an optional peer, `^0.9.0 || ^0.10.0 || ^0.11.0 || ^0.12.0 || ^0.13.0`;
the page needs its `GraphQLProvider`) and handles what a stream that lives for
minutes needs. The bare client never retries, reconnects or deduplicates.

```tsx
import { useLiveSubscription } from '@softistx/alxia-react-router/subscription/react';
import { useRevalidator } from 'react-router';
import { PublicationChangedDocument } from '../generated/graphql';

export function useLivePublication(id: string) {
	const revalidator = useRevalidator();
	return useLiveSubscription(
		PublicationChangedDocument,
		{ id },
		{
			keyOf: ({ publicationChanged }) => publicationChanged.publication.id,
			versionOf: ({ publicationChanged }) =>
				publicationChanged.publication.version,
			onChange: ({ publicationChanged }, { revalidate }) => {
				if (!isOnPage(publicationChanged.publication.id)) revalidate();
			},
			revalidate: () => revalidator.revalidate(),
		},
	); // { status, retry, revalidate }
}
```

| Rule | What it does |
| --- | --- |
| Reconnect | After an end or a failure, the stream is opened again after 1 s, then 2 s, 4 s, up to 30 s, each spread over its upper half so tabs do not reconnect together. An accepted stream resets the wait. `status` is `reconnecting` meanwhile. |
| End classification | A **401** stops at once (the session is over; no reconnecting flicker). Any other **4xx** stops: repeating cannot change it. A **429** waits the `retryAfter` the proxy passes on (`errors[0].extensions.retryAfter`, or the body's), when it is longer than the backoff. A 5xx, a network error, a `realtime.session-ended` inside a 200 stream and a clean complete (the API closes a stream after its lifetime) reconnect. |
| Stopped | `status` is `stopped`; nothing reconnects. `retry()` opens the stream again from `connecting`. |
| Version dedupe | With `keyOf` and `versionOf`, an event whose version is **lower** than the highest seen for its key is dropped; `onChange` gets fresh events only. An event whose `keyOf` is `null` or `undefined` is never dropped. |
| Revalidate | Events are hints and nothing is replayed, so after every reopen but the first the page's data is read again through your `revalidate`: once after 300 ms of quiet, or 2 s after the first request of a burst. `onChange` can ask for one too, with `revalidate()` from its second argument. |
| Cleanup | Timers are cleared on unmount. |

**Reconnect only.** For a stream whose every event is the whole state (a
presence list), leave out `versionOf` and `revalidate`: every event reaches
`onChange`, and a reopen reads nothing since the stream lists everyone on open.

```tsx
const [others, setOthers] = useState<Present[]>([]);
const { status } = useLiveSubscription(
	PresenceDocument,
	{ roomId },
	{ onChange: ({ presence }) => setOthers(presence), skip: !roomId },
);
// on 'stopped' (a 401), drop what was shown
```

`onChange` and `revalidate` are read when they are called, so a new closure
each render does not reopen the stream; only the document and the variables
(by value) do. The rules apart from React are exported too
(`createLiveController`, `classifyEnd`, `backoffDelay`) for a hook of your own.

## Testing

For the hook, mock `@softistx/graphql-client/react`'s `useSubscription` and call the
`onOpen`, `onData`, `onError` and `onComplete` it was given. For the rules, use
`createLiveController` with a `timers` of your own (a fake clock).

Give the proxy a fake API through `fetch`, or start a `Bun.serve` that
answers with an event stream, and call `events.action({ request })`; the
answer is a plain `Response`.
