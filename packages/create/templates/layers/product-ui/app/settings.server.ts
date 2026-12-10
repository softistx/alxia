import type { Identity } from "./identity.server";
import { requireIdentity } from "./session.server";

type Source = Readonly<Record<string, string | undefined>>;

/**
 * The settings page's data: who is signed in, the Clavix issuer (for the
 * « Manage in Clavix » link) and the API's public address (the Integrations
 * card). The values come from the server's environment, never from the page.
 */
export async function settingsPage(
  request: Request,
  identify: (request: Request) => Promise<Identity | null>,
  env: Source = process.env,
) {
  const identity = await requireIdentity(request, identify);
  const api = env["API_PUBLIC_URL"]?.replace(/\/+$/, "");
  return {
    identity,
    issuer: env["CLAVIX_ISSUER"] ?? null,
    apiUrl: api ? `${api}/graphql` : null,
  };
}
