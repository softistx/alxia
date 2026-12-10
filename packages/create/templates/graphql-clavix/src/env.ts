import { parseTrustedProxies } from "@softistx/alxia";
import { defineEnv } from "@softistx/alxia-env";
import { z } from "zod";

// Checked once, when this module is first imported: a malformed variable
// stops the process, with every issue, before it listens. TRUSTED_PROXIES is
// unset by default: the app then reads no forwarding header. Set it
// behind a load balancer (src/context.ts). The CLAVIX_* variables are read
// apart, by src/auth/clavix.ts; REDIS_URL, when set, shares the DPoP replay
// store between instances.
export const env = defineEnv({
  PORT: z.coerce.number().default(3000),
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
  REDIS_URL: z.string().optional(),
});
