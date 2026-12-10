import { data } from "react-router";
import { json } from "./note.server";
import {
  ORGANISATIONS_PATH,
  type OrganisationRow,
  organisationHomePath,
} from "./organisation";

/**
 * Where the signed-in entry (`/home`) sends the viewer: the shell of their
 * only organisation, else the picker (several to choose from, or none yet).
 */
export function entryPathOf(organisations: readonly OrganisationRow[]): string {
  const [only, ...others] = organisations;
  return only && others.length === 0
    ? organisationHomePath(only.id)
    : ORGANISATIONS_PATH;
}

/**
 * The organisation of the URL, as one of the viewer's own. One the viewer is
 * not a member of is a 404, the same as one that does not exist: its id is
 * never confirmed. (The API refuses it too; this is the first guard.)
 */
export function organisationOf(
  organisations: readonly OrganisationRow[],
  id: string | undefined,
): OrganisationRow | undefined {
  if (id === undefined) return undefined;
  const found = organisations.find((organisation) => organisation.id === id);
  if (!found) throw data("Not found", { status: 404 });
  return found;
}

/** The new organisation's name posted as `{ name }`, trimmed; empty when none. */
export async function nameOf(request: Request): Promise<string> {
  const body = await json.readJson(request);
  const name = (body as { name?: unknown } | null)?.name;
  return typeof name === "string" ? name.trim() : "";
}
