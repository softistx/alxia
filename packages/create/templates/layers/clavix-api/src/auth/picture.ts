import type { BaseContext } from "@softistx/alxia";
import type { ClavixResourceEnv } from "@softistx/alxia-clavix/env";
import {
  CLAVIX_MACHINE_SCOPE,
  type ClavixMachine,
  clavixMachine,
} from "@softistx/alxia-clavix/machine";
import {
  type ClavixPictureHandler,
  clavixPictureHandler,
} from "@softistx/alxia-clavix/picture";

// What the picture route reads of the app's context: a viewer, which is null
// for a request that signed nobody in.
export type PictureContext = BaseContext & { viewer: unknown };

// `GET /media/accounts/:accountId/picture?v=…`: the account's Clavix picture,
// read live through the machine client and streamed from this API's origin,
// never copied. It exists only when the machine client is configured
// (CLAVIX_MACHINE_CLIENT_ID and CLAVIX_MACHINE_SECRET_FILE, a client granted
// `clavix:users.read`): without them this returns undefined and the app
// mounts no route. `authorize` decides who may see whom; by default any
// signed-in viewer may see any account's picture. A false answer is a 404,
// like a missing picture. `machine` and `fetch` are for a spec.
export function clavixPictureOf(options: {
  settings: ClavixResourceEnv;
  authorize?: (
    request: Request,
    accountId: string,
    context: PictureContext,
  ) => boolean | Promise<boolean>;
  machine?: Pick<ClavixMachine, "user">;
  fetch?: typeof fetch;
}): ClavixPictureHandler<PictureContext> | undefined {
  const { settings } = options;
  const machine =
    options.machine ??
    (settings.machineClientId !== undefined &&
    settings.machineSecretFile !== undefined
      ? clavixMachine({
          issuer: settings.issuer,
          clientId: settings.machineClientId,
          clientSecretFile: settings.machineSecretFile,
          scope: CLAVIX_MACHINE_SCOPE,
        })
      : undefined);
  if (machine === undefined) return undefined;
  return clavixPictureHandler<PictureContext>({
    machine,
    issuer: settings.issuer,
    authorize:
      options.authorize ?? ((_request, _id, { viewer }) => viewer !== null),
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
  });
}
