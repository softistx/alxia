import { Features, Hero } from "../components/landing-bands";
import { PublicFrame } from "../components/public-frame";
import { translate } from "../i18n";
import { identityOf } from "../identity.server";
import { landingOf } from "../session.server";
import type { Route } from "./+types/landing";

export function meta({ matches }: Route.MetaArgs) {
  const language = matches[0]?.loaderData.language ?? "en";
  return [
    { title: translate("app.name", undefined, language) },
    {
      name: "description",
      content: translate("app.landing.hero.description", undefined, language),
    },
  ];
}

// Public: a visitor sees the landing, a signed-in user goes to the app home.
export async function loader({ request }: Route.LoaderArgs) {
  await landingOf(request, identityOf);
  return null;
}

export default function Landing() {
  return (
    <PublicFrame hero={<Hero />}>
      <Features />
    </PublicFrame>
  );
}
