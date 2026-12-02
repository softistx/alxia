# The bearer guard

This page covers `bearer`: a middleware that makes every request it runs on
require a valid token, reads the token's claims as a typed `user`, and
answers a 401 otherwise (or a 503 when the issuer's signing keys cannot be fetched: [below](#the-503-the-issuers-keys-are-unavailable)).

```ts
import { alxia } from '@softistx/alxia';
import { bearer, createJwt } from '@softistx/alxia-jwt';

const jwt = createJwt({ secret: Bun.env['JWT_SECRET']!, expiresIn: 3600 });

const app = alxia()
	.get('/health', ({ reply }) => reply(200, 'ok'))        // open: declared before the guard
	.use(bearer({ jwt }))
	.get('/me', ({ user, reply }) => reply(200, { sub: user.sub ?? null })); // user: JwtClaims

app.listen(3000);
```

```sh
curl localhost:3000/me -H "authorization: Bearer $TOKEN"
```

## `bearer`

```ts
function bearer<Schema extends StandardSchemaV1 | undefined = undefined>(
	options: BearerOptions<Schema>,
): Bearer<Schema>;
// a middleware that gives `user`, or answers the 401 (the 503 when the issuer's keys are unavailable)
// User<Schema>: the schema's output, or JwtClaims without one

type Bearer<Schema extends StandardSchemaV1 | undefined = undefined> = Middleware<
	Empty,
	Promise<
		| Reply<401, UnauthorizedBody | UnauthorizedProblem>
		| Reply<503, UnavailableBody | UnavailableProblem>
		| Next<{ user: User<Schema> }>
	>
>;

interface BearerOptions<Schema extends StandardSchemaV1 | undefined> {
	readonly jwt: Verifier;
	readonly schema?: Schema;
	readonly cookie?: string;
	readonly authentication?: AuthenticationRequirement;
}
```

`bearer` returns a middleware, given to `app.use`. It applies to the routes
declared **after** `app.use`, in the same app or
[group](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/groups-and-plugins.md);
a route declared before it is open, and cannot read `user`.

Given to the app, it runs on **every** request, an unmatched one too: a request to a path no route serves is refused with the
401 before its 404, so an anonymous caller learns nothing about which paths
exist. Declared in a group, it stays with the group's routes, and an
unmatched request under the group's prefix gets the 404. A path-scoped
`use('/api', bearer(…))` does not compile: a middleware given a path may add
nothing to the context, and `bearer` adds `user`.

### Options

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `jwt` | `Verifier` | — | Verifies the token: what [`createJwt`](tokens.md) returns, with a secret, a key pair or [an identity provider's JWKS](jwks.md), or any object with the same `verify`. |
| `schema` | any Standard Schema | none | Checks the claims; `user` is its output. Without it, `user` is `JwtClaims`. |
| `cookie` | `string` | none | A cookie to read the token from when no `Authorization: Bearer` header carries one. |
| `authentication` | `AuthenticationRequirement` | none | A level of authentication every request behind the guard needs: see [Step-up authentication](#step-up-authentication-rfc-9470). |
| `extension` | `BearerExtension` | none | Another `Authorization` scheme, a step run once the token verified, and its own challenges: see [Extending the guard](#extending-the-guard-another-scheme). |

## Where the token is read

1. The `Authorization` header, as `Bearer <token>`. The scheme is
   case-insensitive (`bearer` works); another scheme, such as `Basic`, is
   ignored as if there were no header. A `Bearer` header with no usable
   token is 401 `missing`; the cookie is not tried.
2. Otherwise, when `cookie` is set, the cookie of that name.
3. Otherwise, a 401 with `reason: 'missing'`.

The header wins: a request with a `Bearer` header and a cookie is judged
on the header alone, even if the header's token is bad and the cookie's
good.

```ts
app.use(bearer({ jwt, cookie: 'token' }));
// Authorization: Bearer <token>      → the header's token
// Cookie: token=<token>              → the cookie's token
// Authorization: Basic …, + cookie   → the cookie's token
// Authorization: Bearer (empty), + cookie → 401 missing
// neither                            → 401 missing
```

## Typing `user` with a schema

Without a schema, `user` is the token's `JwtClaims`: `sub` is
`string | undefined`, and a custom claim is `unknown`. With one, `user` is
the schema's output, and a token whose claims it refuses is a 401 with
`reason: 'claims'` and the issues.

```ts
import { z } from 'zod';

const Claims = z.object({ sub: z.string(), role: z.enum(['admin', 'user']) });

const app = alxia()
	.use(bearer({ jwt, schema: Claims }))
	.get('/me', ({ user, reply }) => reply(200, user)); // user: { sub: string; role: 'admin' | 'user' }
```

Any [Standard Schema](https://standardschema.dev) works — Zod, Valibot,
ArkType. `user` is the schema's *output*: a Zod object strips what it does
not declare, so `user.exp` and `user.iat` are gone unless the schema names
them.

## The 401

Every refusal is a `401`, except `keys_unavailable` (below), with a `WWW-Authenticate` header and this body. The
header is a bare `Bearer` when the request carried no token (`missing`), and
`Bearer error="invalid_token"` when a token was given and refused, as RFC 6750
section 3.1 asks:

```ts
interface UnauthorizedBody {
	readonly error: 'unauthorized';
	readonly reason:
		| 'missing'                                   // no token found
		| 'malformed' | 'algorithm' | 'signature'     // from verify
		| 'expired' | 'not_yet_valid' | 'issuer' | 'audience'
		| 'key' | 'type'                              // a JWKS verifier only ('type': profile rfc9068)
		| 'claims'                                    // refused by the schema
		| 'insufficient_user_authentication';         // valid, but weaker or older than `authentication` asks (RFC 9470)
	readonly issues?: readonly ValidationIssue[];   // with 'claims' only
}
```

```text
401 {"error":"unauthorized","reason":"expired"}
401 {"error":"unauthorized","reason":"claims","issues":[{"target":"headers","path":["role"],"code":"invalid_value","message":"Invalid option: expected one of \"admin\"|\"user\""}]}
```

### As a problem

On an app that answers its errors as RFC 9457 problems, the same 401 is
an `application/problem+json` problem, its challenge kept: `reason` and
`issues` are its extensions, typed `UnauthorizedProblem`.

```text
401 application/problem+json {"type":"about:blank","title":"Unauthorized","status":401,"detail":"The request carries no bearer token","instance":"/me","reason":"missing"}
401 application/problem+json {"type":"about:blank","title":"Unauthorized","status":401,"detail":"The bearer token is refused: expired","instance":"/me","reason":"expired"}
```

The guard reads the format of the app serving the request
(`errorFormat(ctx)`), so it follows the app it is mounted on
([core's errors guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/errors.md)).

The `verify` reasons are explained on [Signing and verifying](tokens.md#verify),
and each one, with its fix, in [Troubleshooting](../troubleshooting.md#responses).
Every route after the guard may answer this 401 or the 503 below: declare
both in your OpenAPI document, and the client you generate from it (with
`@nxgt/openapi-codegen`, say) reads it typed. In the handler, `user` is
the schema's output:

```ts
app.use(bearer({ jwt, schema: Claims })).get('/me', ({ user, reply }) =>
	reply(200, { role: user.role }), // 'admin' | 'user'
);
```

With `claims`, each issue's `path` names the claim and its `target` where
the token was read: `headers` for `Authorization: Bearer`, `cookies` for the
cookie named by `cookie`.

`verify` resolves for any token, whatever its content, so a request to a
guarded route is either let through or answered this 401 — never a 500. A
key that does not fit the algorithm is refused earlier, by `createJwt`, at
startup ([Algorithms and keys](algorithms-and-keys.md#a-key-pair)).

## The 503: the issuer's keys are unavailable

With a JWKS verifier, a token that cannot be checked because the issuer's
keys cannot be fetched (nothing cached within its lifetime plus `staleMs`)
is not a refused token: the guard answers `503 Service Unavailable`, with no
`WWW-Authenticate`, so a BFF does not read it as an expired session and
sign the user out. Invalid and expired tokens keep answering `401`. The
guard knows no retry time, so there is no `Retry-After`.

```text
503 {"error":"unavailable","reason":"keys_unavailable"}
503 application/problem+json {"type":"about:blank","title":"Service Unavailable","status":503,"detail":"The issuer's signing keys are unavailable","instance":"/me","reason":"keys_unavailable"}
```

Types: `UnavailableBody` and `UnavailableProblem`, part of `Bearer`'s reply.

## Step-up authentication (RFC 9470)

A token can be valid and still too weak for one operation (a payment, a
change of e-mail). RFC 9470 answers it with a 401 that tells the client how
to ask the user again. `user` types the claims an issuer uses for it: `acr`
(the level met), `amr` (the methods) and `auth_time` (when the user last
authenticated, in seconds).

```ts
import { bearer, requireAuthentication } from '@softistx/alxia-jwt';

const app = alxia()
	.use(bearer({ jwt }))
	.get('/me', ({ user, reply }) => reply(200, { acr: user.acr ?? null }))
	.post('/pay', (ctx) =>
		requireAuthentication(ctx, ctx.user, {
			acr: ['mfa', 'hwk'],   // accepted levels
			maxAge: 300,           // the user authenticated within 5 minutes
		}) ?? ctx.reply(200, 'paid'));
```

```http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer error="insufficient_user_authentication", error_description="A stronger or more recent authentication is required", acr_values="mfa hwk", max_age=300

{"error":"unauthorized","reason":"insufficient_user_authentication"}
```

The body carries only the reason; under `alxia({ errors: 'problem' })` it is
an RFC 9457 problem with the same `reason`. The header lists the accepted
`acr` values (space-separated) and `max_age` only when the requirement sets
them. The client restarts authorization with them.

```ts
interface AuthenticationRequirement {
	readonly acr?: string | readonly string[]; // accepted values, by preference
	readonly maxAge?: number;                  // seconds since auth_time
	readonly acrOrder?: readonly string[];     // weakest to strongest
}
```

- **`acr`**: the token's `acr` must be one of the accepted values. With
  `acrOrder: ['pwd', 'mfa', 'hwk']`, a level ranked at least as high as the
  lowest accepted one passes too (`hwk` meets `acr: 'mfa'`). A value the
  order does not list never outranks another.
- **`maxAge`**: `auth_time` must be present and `now - auth_time <= maxAge`.
  A token with no `auth_time` fails (ask the issuer to include it when
  `max_age` is requested, as OpenID Connect providers do).
- `checkAuthentication(claims, requirement)` is the same test as a boolean.
- `bearer({ jwt, authentication })` applies one requirement to every route
  behind the guard, after the token is verified; a refused token still gets
  `invalid_token`.

## Extending the guard: another scheme

A package that binds a token to more than its signature (a DPoP proof, a
client certificate) plugs into `bearer` instead of copying it. `extension`
takes three members:

```ts
import { bearer, type BearerExtension } from '@softistx/alxia-jwt';

const extension: BearerExtension<'proof_missing'> = {
	// read beside `Bearer`, compared without case
	schemes: ['DPoP'],
	// runs once the token verified, before the schema
	async bound({ request, token, scheme, claims }) {
		if (claims.cnf === undefined) return undefined; // let the request on
		if (request.headers.get('x-proof') === null) return { reason: 'proof_missing' };
		return { headers: { 'x-proof-checked': 'yes' } }; // let it on, adding headers
	},
	// the WWW-Authenticate value of a refusal; undefined keeps the default
	challenge(reason, scheme) {
		return reason === 'proof_missing' ? 'Proof error="invalid_token"' : undefined;
	},
};

const guard = bearer({ jwt, extension });
```

- `bound` answers `undefined` (continue), `{ headers }` (continue, and the headers go on the response) or a refusal `{ reason, headers? }`, which becomes a `401` whose body `reason` is yours. `scheme` is `Bearer`, one of `schemes` as the client wrote it, or `cookie`.
- The extra reasons are the `Extra` type parameter of `Bearer`, `UnauthorizedBody` and `UnauthorizedProblem`, so a client typed on the 401 sees them.
- A refusal's `headers` are added to the 401; `challenge` is called for every refusal, the core ones included, with the scheme the request used.
- Without `extension` nothing changes.

## Roles after the guard

The guard answers *who*; a `derive` after it answers *may they*. It reads
the typed `user`, and its reply ends the request for the routes after it:

```ts
const app = alxia()
	.use(bearer({ jwt, schema: Claims }))
	.get('/me', ({ user, reply }) => reply(200, user))
	.derive(({ user, reply }) => (user.role === 'admin' ? undefined : reply(403, { error: 'forbidden' as const })))
	.get('/admin/stats', ({ reply }) => reply(200, { users: 42 })); // 200, 401 or 403
```

To guard only some routes, put the guard in a group: its middlewares stay inside
([Groups and plugins](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/groups-and-plugins.md)).

## A login that sets the cookie

The realistic case for a browser: the login route signs a token into an
`httpOnly` cookie, and the guard reads it back from there — or from a
header, for a script.

```ts
import { alxia, validate } from '@softistx/alxia';
import { bearer, createJwt } from '@softistx/alxia-jwt';
import { z } from 'zod';

export const jwt = createJwt({ secret: Bun.env['JWT_SECRET']!, issuer: 'api', expiresIn: 3600 });
const Claims = z.object({ sub: z.string(), role: z.enum(['admin', 'user']) });

export const app = alxia()
	.post('/login', validate({ body: z.object({ user: z.string(), password: z.string() }) }), async ({ body, set, reply }) => {
		const user = await findUser(body.user, body.password); // yours
		if (user === undefined) return reply(401, { error: 'invalid_credentials' as const });
		set.cookies.set('token', await jwt.sign({ sub: user.id, role: user.role }), {
			httpOnly: true,
			secure: true,
			sameSite: 'lax',
			path: '/',
			maxAge: 3600, // the same lifetime as expiresIn
		});
		return reply(204);
	})
	.post('/logout', ({ set, reply }) => {
		set.cookies.delete('token');
		return reply(204);
	})
	.use(bearer({ jwt, schema: Claims, cookie: 'token' }))
	.get('/me', ({ user, reply }) => reply(200, user));
```

Logging out deletes the cookie; it does not revoke the token, which stays
valid until `exp` for whoever copied it. A cookie sent by the browser on
its own needs your CSRF defence on routes that change state — `sameSite`
is a start.

## Testing a guarded route

Sign a token with the same `jwt` and call the app in process — no server,
no network:

```ts
import { expect, test } from 'bun:test';
import { app, jwt } from './app';

test('/me needs a token', async () => {
	const missing = await app.request('/me');
	expect(missing.status).toBe(401);
	expect((await missing.json()).reason).toBe('missing');
	expect(missing.headers.get('www-authenticate')).toBe('Bearer');

	const token = await jwt.sign({ sub: 'ada', role: 'admin' });
	const me = await app.request('/me', { headers: { authorization: `Bearer ${token}` } });
	expect(me.status).toBe(200);
});

test('a refused claim', async () => {
	const token = await jwt.sign({ sub: 'ada', role: 'root' });
	const response = await app.request('/me', { headers: { authorization: `Bearer ${token}` } });
	expect(await response.json()).toMatchObject({ error: 'unauthorized', reason: 'claims' });
});
```

## See also

- [Signing and verifying](tokens.md): the `jwt` the guard is given.
- [Algorithms and keys](algorithms-and-keys.md): a guard that verifies with a public key, or across a key rotation.
- [Troubleshooting](../troubleshooting.md): each 401 `reason`, and the type errors around `user`.
