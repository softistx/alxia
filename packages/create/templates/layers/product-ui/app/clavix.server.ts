import { authMock } from "./auth-mock.server";
import { createClavix } from "./clavix-config.server";

export const clavix = createClavix({ secure: !import.meta.env.DEV });

// Boot: a bad environment stops here, with every variable named. With
// AUTH_MOCK=1 (development only) there is no Clavix to reach.
if (!authMock) await clavix.ready();
