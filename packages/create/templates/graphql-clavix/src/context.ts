import { alxia, trustProxy } from "@softistx/alxia";
import type { GraphQLContext } from "@softistx/alxia-graphql";
import { clavixResourceOf, replayStoreOf } from "./auth/clavix";
import { env } from "./env";
import type { Loaders } from "./loaders";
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
export const resource = clavixResourceOf({
  replay,
  viewerOf: (principal) => {
    if (principal.kind !== "user") return null;
    const known = db.users.get(principal.subject);
    if (known !== undefined) return known;
    const name = principal.claims["name"];
    const user = {
      id: principal.subject,
      name: typeof name === "string" && name !== "" ? name : principal.subject,
    };
    db.users.set(user.id, user);
    return user;
  },
});

// The base: what every resolver reads, decorated or derived here.
//
// Behind Cloudflare: TRUSTED_PROXIES=cloudflare,172.16.0.0/12 (`cloudflare` is
// its published ranges, then your own proxy's).
// Behind a load balancer, set TRUSTED_PROXIES to its range: its
// X-Forwarded-For then sets ctx.ip, and a forwarding header from any other
// connection is refused with a 403. A request that carries none, a health
// probe's, passes from anywhere. Unset, no forwarding header is read.
export function createBase(trusted: string[] | undefined) {
  return alxia({
    ...(trusted && { proxy: trustProxy({ trusted, untrusted: "refuse" }) }),
  })
    .decorate({ env, db })
    .use(resource.viewer);
}

export const base = createBase(env.TRUSTED_PROXIES);

// A resolver's context: graxia's, the base's (`env`, `db`, `viewer`) and the
// per-request `loaders` that src/app.ts's `context` option builds. The
// generated `Resolvers` takes it (codegen.ts: `contextType`).
export type Context = GraphQLContext<typeof base, { loaders: Loaders }>;
