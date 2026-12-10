import { health } from "@softistx/alxia";
import { clavixPictureRoute } from "@softistx/alxia-clavix/picture";
import { graphql } from "@softistx/alxia-graphql";
import { clavixSettings } from "./auth/clavix";
import { clavixPictureOf } from "./auth/picture";
import { base } from "./context";
import { createLoaders } from "./loaders";
import { schema } from "./schema";

// The probes (GET /health, GET /ready), then POST and GET /graphql, behind
// the base's middlewares. Subscriptions are served over server-sent events.
// The IDE (GraphiQL, on a browser's GET) follows alxia's dev switch: on
// under `bun dev` (NODE_ENV=development), off otherwise. `context` builds the
// loaders anew for each request, so a loader's cache is never shared.
const api = base
  .plugin(health())
  .plugin((app) =>
    graphql(app, { schema, context: () => ({ loaders: createLoaders() }) }),
  );

// GET /media/accounts/:accountId/picture, the account's Clavix picture, only
// when the machine client's variables are set (CLAVIX_MACHINE_*): without
// them the route does not exist.
const picture = clavixPictureOf({ settings: clavixSettings });
export const app =
  picture === undefined ? api : api.plugin(clavixPictureRoute(picture));

export type App = typeof app;
