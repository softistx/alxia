# Serving account pictures

An app that signs in with Clavix shows the account's Clavix picture, read live and never copied, from its own origin so the CSP stays `img-src 'self'`. Two halves share one path, `GET /media/accounts/:accountId/picture?v=<pictureVersion>`:

1. the **API** answers it with `clavixPictureHandler` (`@softistx/alxia-clavix/picture`);
2. the **BFF** relays it with `accountPictureRelay` (`@softistx/alxia-react-router/media`);
3. the page builds the `src` with `accountPictureUrl` (`@softistx/alxia-react-router/media/client`).

## 1. The API route

The handler reads the picture's URL through the [machine client](machine-users.md)'s `user` (the client needs `clavix:users.read`, so pass `scope: CLAVIX_MACHINE_SCOPE`), then fetches the image from the issuer's origin and streams it.

```ts
import { alxia } from '@softistx/alxia';
import { clavixMachine, CLAVIX_MACHINE_SCOPE } from '@softistx/alxia-clavix/machine';
import { clavixPictureHandler, clavixPictureRoute } from '@softistx/alxia-clavix/picture';

const issuer = 'https://acme.clavix.example.com';
const machine = clavixMachine({
	issuer,
	clientId: 'provisioner',
	clientSecretFile: '/run/secrets/clavix_machine',
	scope: CLAVIX_MACHINE_SCOPE,
});

const picture = clavixPictureHandler({
	machine,
	issuer,
	// The app decides who may see whom. `false` answers 404, like a missing picture.
	authorize: async (request, accountId) => canSee(request, accountId),
});

declare function canSee(request: Request, accountId: string): Promise<boolean>;

export const app = alxia().plugin(clavixPictureRoute(picture)); // GET /media/accounts/:accountId/picture
```

A handler cannot return a raw `Response` in alxia, so `clavixPictureRoute` is a middleware that answers. To mount it yourself, call `picture(request, accountId, context)` from your own route.

### Reading the viewer in `authorize`

The route passes its context to `authorize` as the third argument, so a viewer an earlier middleware resolved is at hand. Type it with the handler's `Ctx`: the plugin then requires it, and mounting the route on an app that does not give a `viewer` is a compile error.

```ts
import { alxia, type BaseContext } from '@softistx/alxia';
import { clavixPictureHandler, clavixPictureRoute } from '@softistx/alxia-clavix/picture';

type Ctx = BaseContext & { viewer: { canSee(accountId: string): boolean } | null };

declare const machine: Parameters<typeof clavixPictureHandler>[0]['machine'];
declare const issuer: string;
declare function viewerOf(request: Request): Ctx['viewer'];

const picture = clavixPictureHandler<Ctx>({
	machine,
	issuer,
	authorize: (_request, accountId, { viewer }) => viewer?.canSee(accountId) ?? false,
});

export const app = alxia()
	.derive(({ request }) => ({ viewer: viewerOf(request) }))
	.plugin(clavixPictureRoute(picture));
```

A handler mounted by hand passes the context itself: `picture(request, params.accountId, context)`.

| Option | Default |
| --- | --- |
| `machine` | required; only `user` is used |
| `issuer` | required; the only origin a picture is fetched from |
| `authorize(request, accountId, context)` | required; `context` is the route's context (see "Reading the viewer in `authorize`" above), a callback that reads only the request keeps working |
| `allowedOrigins` | none; extra origins for a picture host apart from the issuer |
| `maxBytes` | 2 MiB; a picture over it is a 404 |
| `timeoutMs` | 10 000 |
| `fetch` | the global one |

### What it answers

| Status | When |
| --- | --- |
| 200 | the image, streamed, with `ETag`, `Cache-Control: private, max-age=31536000, immutable` when `v` is given and `private, max-age=60` otherwise |
| 304 | `If-None-Match` names the picture's ETag (a hash of its URL); the image is not fetched |
| 404 | `authorize` said no, the id or `v` is malformed, the user does not exist or has no picture, or the picture is refused (below): the avatar shows initials |
| 405 | a method other than `GET` and `HEAD` |
| 503 | Clavix or the picture's host is unreachable or answers an error; `retry-after: 30` |

### What it refuses to fetch

- A picture whose URL is not on the issuer's origin (or `allowedOrigins`), or that carries credentials in the URL: never requested.
- A redirect is followed only to an allowed origin, at most three times; any other is a 404.
- A content type that is not `image/*`, and any SVG (it can carry script).
- A declared size over `maxBytes`, or a body that grows past it while streaming (the stream is cut).

## 2. The BFF route

See [Media through the BFF](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/media.md#account-pictures): the same path on the app's origin, same-site only, a session required, the request signed through a hook.

## 3. The avatar

```tsx
import { accountPictureUrl } from '@softistx/alxia-react-router/media/client';

<Avatar src={accountPictureUrl(member.id, member.pictureVersion)} name={member.name} />;
```

Bump `pictureVersion` when the user's `user.avatarChanged` webhook arrives (see [Receiving webhooks](receiving-webhooks.md)): the new `v` busts the year-long cache.
