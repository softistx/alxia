import { parseTrustedProxies } from "@softistx/alxia";
import { defineEnv } from "@softistx/alxia-env";
import { z } from "zod";

// `bun dev` and `bun test` run in development and test; anything else,
// production included, is a deployment.
const local = ["development", "test"].includes(Bun.env.NODE_ENV ?? "");

// Checked once, when this module is first imported: a missing or malformed
// variable stops the process, with every issue, before it listens. Secrets
// print as `***`. API_KEY defaults to `dev-key` in development and test
// alone: deployed, it is required. API_DOCS serves the API reference at
// /docs: on in development, off unless set elsewhere. TRUSTED_PROXIES is
// unset by default: the app then reads no forwarding header. Set it
// behind a load balancer (src/context.ts).
export const env = defineEnv(
  {
    PORT: z.coerce.number().default(3000),
    API_KEY: local ? z.string().min(1).default("dev-key") : z.string().min(1),
    API_DOCS: z.stringbool().default(Bun.env.NODE_ENV === "development"),
    TRUSTED_PROXIES: z
      .string()
      .transform((list, ctx) => {
        try {
          const ranges = parseTrustedProxies(list);
          return ranges.length > 0 ? ranges : undefined;
        } catch (error) {
          ctx.issues.push({
            code: "custom",
            message: (error as Error).message,
            input: list,
          });
          return z.NEVER;
        }
      })
      .optional(),
  },
  { secret: ["API_KEY"] },
);
