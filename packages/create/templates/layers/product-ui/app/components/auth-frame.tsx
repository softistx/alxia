import {
  AuthCardBrand,
  AuthCardLegal,
  AuthVisual,
  LanguageSwitcher,
} from "@softistx/material/components";
import { Illustration } from "@softistx/material/illustrations";
import { useTranslation } from "../i18n";
import { AppLink } from "./app-link";
import { BrandMark } from "./brand-mark";

/** The minimal frame of an auth page: no site header, no site footer. */
export function useAuthFrame() {
  const { t } = useTranslation();
  return {
    // The logo alone at the top, in the theme's primary, a link home.
    brand: (
      <AuthCardBrand
        href="/"
        label={t("app.auth.home")}
        logo={<BrandMark decorative className="size-10" />}
        linkComponent={AppLink}
      />
    ),
    // One discreet line at the bottom: the legal links and the language picker.
    footer: (
      <AuthCardLegal
        links={[
          { label: t("app.public.terms"), href: "/terms" },
          { label: t("app.public.privacy"), href: "/privacy" },
        ]}
        languageSwitcher={<LanguageSwitcher variant="link" />}
        // Links in text keep their underline (WCAG 1.4.1); button links never have one.
        className="[&_a]:underline [&_a]:underline-offset-2"
        linkComponent={AppLink}
      />
    ),
    backdrop: false,
  } as const;
}

/**
 * The illustrated side of sign-in, shown from 768 px: a flat tint of the
 * primary, a scene, a headline, a line and three benefits. Decoration only:
 * the form side keeps the page's `h1`.
 */
export function AuthSide() {
  const { t } = useTranslation();
  const benefits = (["one", "two", "three"] as const).map((id, index) => ({
    icon: (["lock", "bolt", "shield-halved"] as const)[index] ?? "lock",
    title: t(`app.auth.visual.${id}.title`),
    description: t(`app.auth.visual.${id}.text`),
  }));
  return (
    <AuthVisual
      scene={<Illustration scene="sign-in" size="lg" />}
      headline={t("app.auth.visual.headline")}
      description={t("app.auth.visual.description")}
      benefits={benefits}
    />
  );
}
