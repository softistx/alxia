import { alxia, trustProxy } from "@softistx/alxia";
import type { GraphQLContext } from "@softistx/alxia-graphql";
import { clavixResourceOf, replayStoreOf } from "./auth/clavix";
import { authMock, mockViewer } from "./auth/mock";
import { env } from "./env";
import type { Loaders } from "./loaders";
import { mailerOf } from "./mail/mailer";
import { db } from "./store";

// The viewer is the account Clavix signed in: `resource.viewer` verifies the
// request's DPoP-bound access token and proof, then calls `viewerOf` with the
// verified principal. A query may be anonymous (`viewer` is null with no
// Authorization header), so a resolver that needs a user refuses (`addNote`);
// a bad token, proof or scope never reaches a resolver: it is a 401 or a 403.
// `viewerOf` maps the principal to this app's user, created on first sight;
// only a person signs in here, never a machine client. Return null to refuse
// an account (disabled, erased).
const replay = await replayStoreOf(env.REDIS_URL);

// The mailer, chosen once from the environment (src/mail/mailer.ts): bumail's
// Mail API, else SMTP, else the console in development, else disabled.
// A resolver sends with `sendInBackground(ctx.mail, message)` (same module):
// the request never waits for the transport.
export const { mailer: mail } = await mailerOf();

export function userOf(id: string, name: unknown) {
  const known = db.users.get(id);
  if (known !== undefined) return known;
  const user = {
    id,
    name: typeof name === "string" && name !== "" ? name : id,
  };
  db.users.set(user.id, user);
  return user;
}

export const resource = clavixResourceOf({
  replay,
  viewerOf: (principal) =>
    principal.kind === "user"
      ? userOf(principal.subject, principal.claims["name"])
      : null,
});

// With AUTH_MOCK=1 (development only, src/auth/mock.ts) the viewer is read
// from the `x-mock-user` header instead of a Clavix token.
// The cast is safe: mockViewer sets the same `viewer` context key to the same
// User type, only the middleware's generic parameters differ.
export function viewerOf(mocked: boolean): typeof resource.viewer {
  return mocked
    ? (mockViewer((id) =>
        userOf(id, `Mock ${id}`),
      ) as unknown as typeof resource.viewer)
    : resource.viewer;
}

const viewer = viewerOf(authMock);

// The base: what every resolver reads, decorated or derived here.
//
// Behind a load balancer, set TRUSTED_PROXIES to its range: its
// X-Forwarded-For then sets ctx.ip, and a forwarding header from any other
// connection is refused with a 403. Unset, no forwarding header is read.
export function createBase(trusted: string[] | undefined) {
  return alxia({
    ...(trusted && { proxy: trustProxy({ trusted, untrusted: "refuse" }) }),
  })
    .decorate({ env, db, mail })
    .use(viewer);
}

export const base = createBase(env.TRUSTED_PROXIES);

// A resolver's context: graxia's, the base's (`env`, `db`, `mail`, `viewer`) and the
// per-request `loaders` that src/app.ts's `context` option builds. The
// generated `Resolvers` takes it (codegen.ts: `contextType`).
export type Context = GraphQLContext<typeof base, { loaders: Loaders }>;
