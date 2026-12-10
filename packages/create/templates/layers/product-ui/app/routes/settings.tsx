import {
  ActivityContent,
  Icon,
  SettingsLayout,
  type SettingsSection,
} from "@softistx/material/components";
import {
  AppearanceSection,
  GeneralSection,
  IntegrationsSection,
} from "../components/settings-sections";
import { translate, useTranslation } from "../i18n";
import { identityOf } from "../identity.server";
import { settingsPage } from "../settings.server";
import type { Route } from "./+types/settings";

export function meta({ matches }: Route.MetaArgs) {
  const language = matches[0]?.loaderData.language ?? "en";
  return [{ title: translate("app.settings.title", undefined, language) }];
}

export function loader({ request }: Route.LoaderArgs) {
  return settingsPage(request, identityOf);
}

// Sections are `?section=`: Général first, then Apparence, then Intégrations
// (a plug icon, after Apparence). Settings never shows Apparence alone.
export default function Settings({ loaderData }: Route.ComponentProps) {
  const { identity, issuer, apiUrl } = loaderData;
  const { t } = useTranslation();
  const sections: SettingsSection[] = [
    {
      id: "general",
      title: t("app.settings.general.title"),
      description: t("app.settings.general.description"),
      icon: <Icon name="user" aria-hidden="true" />,
      keywords: t("app.settings.general.keywords"),
      content: <GeneralSection identity={identity} issuer={issuer} />,
    },
    {
      id: "appearance",
      title: t("app.settings.appearance.title"),
      description: t("app.settings.appearance.description"),
      icon: <Icon name="palette" aria-hidden="true" />,
      keywords: t("app.settings.appearance.keywords"),
      content: <AppearanceSection />,
    },
    ...(apiUrl
      ? [
          {
            id: "integrations",
            title: t("app.settings.integrations.title"),
            description: t("app.settings.integrations.description"),
            icon: <Icon name="plug" aria-hidden="true" />,
            keywords: t("app.settings.integrations.keywords"),
            content: <IntegrationsSection apiUrl={apiUrl} />,
          } satisfies SettingsSection,
        ]
      : []),
  ];
  return (
    <ActivityContent
      title={t("app.settings.title")}
      subtitle={t("app.settings.subtitle")}
      headerTone="tint"
      titleSize="headline"
      inset
    >
      <SettingsLayout
        sections={sections}
        hideTitle
        breakpoint="container"
        frame
      />
    </ActivityContent>
  );
}
