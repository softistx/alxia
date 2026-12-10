import { ORGANISATIONS_QUERY } from "./graphql/documents";
import { execute } from "./graphql.server";
import type { OrganisationRow } from "./organisation";

/** The organisations the viewer belongs to, from the API. */
export async function organisationsOf(
  request: Request,
): Promise<OrganisationRow[]> {
  const { organisations } = await execute(request, ORGANISATIONS_QUERY);
  return organisations;
}
