import { createClavix } from "./clavix-config.server";

export const clavix = createClavix({ secure: !import.meta.env.DEV });

// Boot: a bad environment stops here, with every variable named.
await clavix.ready();
