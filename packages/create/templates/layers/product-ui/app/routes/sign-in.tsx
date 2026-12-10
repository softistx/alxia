import {
  clavixMessages,
  clavixNoticeText,
  clavixToneOf,
} from "@softistx/alxia-react-router/clavix";
import { clavixNoticeReferenceOf } from "@softistx/alxia-react-router/clavix/react";
import { AuthCard, LinkButton } from "@softistx/material/components";
import { authMock } from "../auth-mock.server";
import { clavix } from "../clavix.server";
import { AuthSide, useAuthFrame } from "../components/auth-frame";
import { translate, useTranslation } from "../i18n";
import { signInPage } from "../session.server";
import type { Route } from "./+types/sign-in";

export function meta({ matches }: Route.MetaArgs) {
  const language = matches[0]?.loaderData.language ?? "en";
  return [{ title: translate("app.signIn", undefined, language) }];
}

export function loader({ request }: Route.LoaderArgs) {
  return signInPage(request, { clavix, authMock });
}

export default function SignIn({ loaderData }: Route.ComponentProps) {
  const { notice, startHref, endSessionUrl } = loaderData;
  const { t, i18n } = useTranslation();
  const frame = useAuthFrame();
  const words = clavixMessages[i18n.language];
  const said = notice ? clavixNoticeText(notice, words) : null;
  const reference = notice ? clavixNoticeReferenceOf(notice) : undefined;
  return (
    <AuthCard
      {...frame}
      layout="split"
      visual={<AuthSide />}
      title={t("app.signIn")}
      description={t("app.auth.description", { name: t("app.name") })}
      {...(notice && said
        ? { notice: said.text, noticeTone: clavixToneOf(notice) }
        : {})}
      {...(reference ? { noticeReference: reference } : {})}
    >
      <LinkButton to={startHref} reloadDocument variant="filled" size="lg">
        {words.continue}
      </LinkButton>
      {endSessionUrl ? (
        <LinkButton to={endSessionUrl} reloadDocument variant="tonal">
          {words.signOutOfProvider}
        </LinkButton>
      ) : null}
    </AuthCard>
  );
}
