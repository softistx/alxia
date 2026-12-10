import {
  type ClavixResource,
  clavixResource,
  type DpopReplayStore,
  memoryDpopReplayStore,
  type ViewerOf,
} from "@softistx/alxia-clavix";
import { type ClavixResourceEnv, clavixEnv } from "@softistx/alxia-clavix/env";
import type { RedisTarget } from "@softistx/alxia-redis";

// The CLAVIX_* variables, read and checked once, when this module is first
// imported: a wrong or partial set stops the process with one error naming
// every refused variable, never a value. This API verifies Clavix access
// tokens, so the issuer, the audience and the API's public origin are
// required. A spec sets them before it imports this module.
export const clavixSettings: ClavixResourceEnv = requireScope(
  clavixEnv({ resource: true }),
);

// A token is accepted only when it carries this API's scope: an empty
// CLAVIX_SCOPE would accept every token of the audience, so the start is
// refused instead (fails closed).
export function requireScope(settings: ClavixResourceEnv): ClavixResourceEnv {
  if (settings.scope === undefined || settings.scope === "")
    throw new Error(
      "CLAVIX_SCOPE is required: name the scope this API's access tokens must carry (the .env.example sets `notes`).",
    );
  return settings;
}

// Where the DPoP proofs already seen are remembered, so a proof replayed is
// refused: Redis when REDIS_URL is set (shared by every instance, survives a
// restart), the process's memory otherwise (development and tests only).
export async function replayStoreOf(
  redisUrl: string | undefined,
  options: {
    nodeEnv?: string | undefined;
    warn?: (message: string) => void;
    connect?: (url: string) => Promise<{ client: RedisTarget }>;
  } = {},
): Promise<DpopReplayStore> {
  if (redisUrl === undefined || redisUrl === "") {
    if ((options.nodeEnv ?? Bun.env["NODE_ENV"]) === "production")
      (options.warn ?? console.warn)(
        "clavix: REDIS_URL is unset, so replayed DPoP proofs are remembered per process. Run one replica, or set REDIS_URL.",
      );
    return memoryDpopReplayStore();
  }
  const { redisDpopReplayStore } = await import("@softistx/alxia-redis");
  const connect =
    options.connect ?? (await import("@softistx/redis")).connectRedis;
  const redis = await connect(redisUrl);
  return redisDpopReplayStore(redis.client, { name: "app:dpop" });
}

// The resource guard: `resource.viewer` is a middleware that reads the
// request's access token and DPoP proof and adds `viewer` (null with no
// Authorization header) to every route after it. A bad token, proof or scope
// is a 401 or a 403 before any route runs; a store or `viewerOf` that fails is
// a 503, never a 401. `viewerOf` is the one function the app writes: it maps
// the verified principal to its own viewer, or to null for an account that
// must not get in.
export function clavixResourceOf<Viewer>(options: {
  settings?: ClavixResourceEnv;
  replay: DpopReplayStore;
  viewerOf: ViewerOf<Viewer>;
}): ClavixResource<Viewer> {
  const settings = options.settings ?? clavixSettings;
  return clavixResource<Viewer>({
    issuer: settings.issuer,
    audience: settings.audience,
    origin: settings.origin,
    scope: settings.scope,
    replay: options.replay,
    viewerOf: options.viewerOf,
    onError: (error) => console.error("clavix:", error),
  });
}
