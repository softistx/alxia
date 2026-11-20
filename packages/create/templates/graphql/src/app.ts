import { health } from "@softistx/alxia";
import { graphql } from "@softistx/alxia-graphql";
import { base } from "./context";
import { createLoaders } from "./loaders";
import { schema } from "./schema";

// The probes (GET /health, GET /ready), then POST and GET /graphql, behind
// the base's middlewares. Subscriptions are served over server-sent events.
// The IDE (GraphiQL, on a browser's GET) follows alxia's dev switch: on
// under `bun dev` (NODE_ENV=development), off otherwise. `context` builds the
// loaders anew for each request, so a loader's cache is never shared.
export const app = base
  .plugin(health())
  .plugin((app) =>
    graphql(app, { schema, context: () => ({ loaders: createLoaders() }) }),
  );

export type App = typeof app;
