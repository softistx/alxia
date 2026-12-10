import { redirect } from "react-router";
import { identityOf } from "../identity.server";
import { entryPathOf } from "../organisation.server";
import { organisationsOf } from "../organisation-api.server";
import { requireIdentity } from "../session.server";
import type { Route } from "./+types/entry";

// The signed-in entry (`/home`, where the sign-in and the landing send the
// viewer): no page of its own. Their only organisation opens its shell at
// once; several, or none yet, go to the picker.
export async function loader({ request }: Route.LoaderArgs) {
  await requireIdentity(request, identityOf);
  throw redirect(entryPathOf(await organisationsOf(request)));
}
