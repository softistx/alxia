import { LegalPage } from "../components/legal-page";
import { translate } from "../i18n";
import type { Route } from "./+types/terms";

export function meta({ matches }: Route.MetaArgs) {
  const language = matches[0]?.loaderData.language ?? "en";
  return [{ title: translate("app.legal.terms.title", undefined, language) }];
}

export default function Page() {
  return <LegalPage page="terms" />;
}
