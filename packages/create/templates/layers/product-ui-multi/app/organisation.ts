// Shared by the server and the browser: no server-only import here.

/** An organisation as the viewer sees it: who they are in it. */
export type OrganisationRow = {
  id: string;
  name: string;
  role: string;
};

/** The picker and the "New organisation" form live outside the shell. */
export const ORGANISATIONS_PATH = "/organisations";

/** An organisation's home. The tenant is its id in the path, never a slug. */
export function organisationHomePath(id: string): string {
  return `${ORGANISATIONS_PATH}/${encodeURIComponent(id)}/home`;
}
