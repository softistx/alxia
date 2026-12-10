import { Alert, LandingSection } from "@softistx/material/components";
import { useTranslation } from "../i18n";
import { PublicFrame } from "./public-frame";

type Props = { page: "terms" | "privacy" };

/**
 * A legal page in the public frame. Its text is a PLACEHOLDER: the template
 * never invents legal terms, so a warning says so until the product's own
 * words replace `app.legal.<page>.body` in `i18n/resources.ts`.
 */
export function LegalPage({ page }: Props) {
  const { t } = useTranslation();
  return (
    <PublicFrame>
      <LandingSection
        tone="background"
        width="narrow"
        align="start"
        title={t(`app.legal.${page}.title`)}
      >
        <div className="flex flex-col gap-4">
          <Alert
            variant="warning"
            title={t("app.legal.placeholder.title")}
            description={t("app.legal.placeholder.text")}
          />
          <p>{t(`app.legal.${page}.body`)}</p>
        </div>
      </LandingSection>
    </PublicFrame>
  );
}
