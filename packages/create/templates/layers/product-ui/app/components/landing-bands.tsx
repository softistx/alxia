import {
  FeatureCard,
  Icon,
  IconTile,
  LandingSection,
  LinkButton,
  ResponsiveGrid,
} from "@softistx/material/components";
import { Illustration } from "@softistx/material/illustrations";
import { useTranslation } from "../i18n";
import { START_PATH } from "./public-frame";

const FEATURES = [
  { id: "one", icon: "bolt" },
  { id: "two", icon: "users" },
  { id: "three", icon: "shield-halved" },
] as const;

/** The landing's first band: the page's one `h1`, a scene and the way in. */
export function Hero() {
  const { t } = useTranslation();
  return (
    <LandingSection
      variant="hero"
      tone="ground"
      eyebrow={t("app.landing.hero.eyebrow")}
      title={t("app.landing.hero.title")}
      description={t("app.landing.hero.description")}
      media={
        <div aria-hidden="true" className="grid place-items-center">
          <Illustration scene="welcome" size="lg" />
        </div>
      }
      actions={
        <>
          <LinkButton to={START_PATH} reloadDocument variant="filled" size="lg">
            {t("app.landing.hero.start")}
          </LinkButton>
          <LinkButton to="/#features" variant="tonal" size="lg">
            {t("app.landing.hero.more")}
          </LinkButton>
        </>
      }
    />
  );
}

/** Three benefits, each a card with its icon. Replace them with the product's. */
export function Features() {
  const { t } = useTranslation();
  return (
    <LandingSection
      id="features"
      tone="muted"
      title={t("app.landing.features.title")}
      description={t("app.landing.features.description")}
    >
      <ResponsiveGrid minItem="lg" gap="lg">
        {FEATURES.map(({ id, icon }) => (
          <FeatureCard
            key={id}
            className="h-full text-start"
            icon={
              <IconTile size="lg" variant="filled" color="primary">
                <Icon name={icon} className="size-6" />
              </IconTile>
            }
            iconVariant="none"
            title={t(`app.landing.features.items.${id}.title`)}
            description={t(`app.landing.features.items.${id}.text`)}
          />
        ))}
      </ResponsiveGrid>
    </LandingSection>
  );
}
