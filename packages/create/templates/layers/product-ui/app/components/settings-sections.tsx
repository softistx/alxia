import { clavixAccountMessages } from "@softistx/alxia-react-router/clavix";
import { ManagedIdentityCard } from "@softistx/alxia-react-router/clavix/react";
import {
  Card,
  CopyValue,
  LanguageSwitcher,
  Typography,
} from "@softistx/material/components";
import { ThemePicker } from "@softistx/material/theme-picker";
import { useTranslation } from "../i18n";
import type { Identity } from "../identity.server";

type GeneralProps = {
  identity: Identity;
  /** The Clavix issuer: the « Manage in Clavix » link is left out without one. */
  issuer: string | null;
};

/**
 * Général: the language, then the identity. The identity lives in Clavix, so
 * it is read-only here, with a link to the account page.
 */
export function GeneralSection({ identity, issuer }: GeneralProps) {
  const { t, i18n } = useTranslation();
  return (
    <div className="grid gap-6">
      <div className="grid max-w-sm gap-2">
        <LanguageSwitcher variant="field" />
        <Typography variant="body-sm" tone="muted">
          {t("app.settings.general.languageHint")}
        </Typography>
      </div>
      <ManagedIdentityCard
        name={identity.name}
        email={identity.email}
        picture={identity.picture}
        issuer={issuer}
        messages={clavixAccountMessages[i18n.language === "fr" ? "fr" : "en"]}
      />
    </div>
  );
}

/**
 * Apparence: material's theme picker. `lavande` is the default and the only
 * theme this app owns none of: the tiles are the library's built-in themes.
 * A tile applies at once and is kept on this device; no Save.
 */
export function AppearanceSection() {
  const { t } = useTranslation();
  return (
    <div className="grid gap-6">
      <Typography variant="body-md" tone="muted">
        {t("app.settings.appearance.hint")}
      </Typography>
      <ThemePicker />
    </div>
  );
}

/**
 * Intégrations: one card per integration. This one shows the API's address.
 * An app that adds an MCP server (or API keys, webhooks) adds a card here: its
 * URL and tenant id in `CopyValue` from the loader, the ready command in a
 * `CodeBlock` (`claude mcp add --scope user --transport http <app> "<url>"`)
 * and numbered steps, the first saying to restart open Claude Code sessions.
 */
export function IntegrationsSection({ apiUrl }: { apiUrl: string }) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-4">
      <Card surface="flat" className="grid gap-4 p-4">
        <div className="grid gap-1">
          <Typography as="h3" variant="title-md" emphasized>
            {t("app.settings.integrations.api.title")}
          </Typography>
          <Typography variant="body-md" tone="muted">
            {t("app.settings.integrations.api.description")}
          </Typography>
        </div>
        <div className="grid min-w-0 gap-1">
          <Typography variant="label-md" tone="muted">
            {t("app.settings.integrations.api.url")}
          </Typography>
          <CopyValue
            value={apiUrl}
            wrap="smart"
            label={t("app.settings.integrations.api.copy")}
            className="w-full"
          />
        </div>
        <ol className="list-decimal space-y-1 ps-5 text-sm text-muted-foreground">
          <li>{t("app.settings.integrations.api.step1")}</li>
          <li>{t("app.settings.integrations.api.step2")}</li>
          <li>{t("app.settings.integrations.api.step3")}</li>
        </ol>
      </Card>
    </div>
  );
}
