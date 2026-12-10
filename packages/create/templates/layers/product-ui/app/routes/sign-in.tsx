import {
  clavixMessages,
  clavixNoticeText,
  clavixToneOf,
} from "@softistx/alxia-react-router/clavix";
import { Alert, LinkButton } from "@softistx/material/components";
import { data, redirect } from "react-router";
import { authMock } from "../auth-mock.server";
import { clavix } from "../clavix.server";
import { translate, useTranslation } from "../i18n";
import type { Route } from "./+types/sign-in";

export function meta({ matches }: Route.MetaArgs) {
  const language = matches[0]?.loaderData.language ?? "en";
  return [{ title: translate("app.signIn", undefined, language) }];
}

export async function loader({ request }: Route.LoaderArgs) {
  // With AUTH_MOCK=1 there is nobody to sign in at.
  if (authMock) throw redirect("/");
  // Clavix is the only way in: this throws the redirect straight to it unless
  // the page has something to say (signed out, session ended, refused).
  const { headers, ...page } = await clavix.landing(request);
  return data(page, { headers });
}

const VARIANTS = { error: "error", warning: "warning", info: "info" } as const;

export default function SignIn({ loaderData }: Route.ComponentProps) {
  const { notice, startHref, endSessionUrl } = loaderData;
  const { t, i18n } = useTranslation();
  const words = clavixMessages[i18n.language];
  const said = notice ? clavixNoticeText(notice, words) : null;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">{t("app.signIn")}</h1>
      {notice && said ? (
        <Alert
          icon={null}
          variant={VARIANTS[clavixToneOf(notice)]}
          description={
            said.reference ? `${said.text} (${said.reference})` : said.text
          }
        />
      ) : null}
      <LinkButton to={startHref} reloadDocument variant="filled">
        {words.continue}
      </LinkButton>
      {endSessionUrl ? (
        <LinkButton to={endSessionUrl} reloadDocument variant="tonal">
          {words.signOutOfProvider}
        </LinkButton>
      ) : null}
    </main>
  );
}
