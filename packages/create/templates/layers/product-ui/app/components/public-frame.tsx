import {
  PublicFrame as MaterialPublicFrame,
  PublicFooter,
} from "@softistx/material/components";
import type { ReactNode } from "react";
import { useTranslation } from "../i18n";
import { AppLink } from "./app-link";
import { BrandMark } from "./brand-mark";

/** Where the header's « Sign in » goes: straight to Clavix, back to the app home. */
export const START_PATH = "/auth/clavix?next=/home";

type Props = {
  /** The first band of a page that has one (the landing's hero). */
  hero?: ReactNode;
  children: ReactNode;
};

/**
 * The frame of the public pages: a header with the logo and « Sign in », the
 * page, and the footer. Auth pages stay outside it (see `AuthFrame`). The
 * language picker is the frame's, in the header; the signed-in shell has none.
 */
export function PublicFrame({ hero, children }: Props) {
  const { t } = useTranslation();
  return (
    <MaterialPublicFrame
      logo={<BrandMark decorative />}
      name={t("app.name")}
      navigationLabel={t("app.public.navigation")}
      linkComponent={AppLink}
      signInHref={START_PATH}
      signInLabel={t("app.signIn")}
      signInVariant="tonal"
      showSignUp={false}
      hero={hero}
      footer={
        <PublicFooter
          brand={
            <span className="inline-flex items-center gap-2 font-semibold">
              <BrandMark decorative />
              {t("app.name")}
            </span>
          }
          name={t("app.name")}
          tagline={t("app.public.tagline")}
          linkComponent={AppLink}
          legalTitle={t("app.public.legal")}
          termsHref="/terms"
          termsLabel={t("app.public.terms")}
          privacyHref="/privacy"
          privacyLabel={t("app.public.privacy")}
          rights={t("app.public.rights", {
            year: new Date().getFullYear(),
            name: t("app.name"),
          })}
        />
      }
    >
      {children}
    </MaterialPublicFrame>
  );
}
