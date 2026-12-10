import { setLanguage } from "../language.server";
import type { Route } from "./+types/language";

// A resource route: no page, only the language picker's POST.
export async function action({ request }: Route.ActionArgs) {
  return setLanguage(request);
}
