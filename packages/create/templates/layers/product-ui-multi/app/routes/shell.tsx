import {
  ActivityLayout,
  type MenuItem,
  type WorkspaceOption,
} from "@softistx/material/components";
import { Outlet } from "react-router";
import { AccountControls } from "../components/account-controls";
import { AppLink } from "../components/app-link";
import { BrandMark } from "../components/brand-mark";
import { FeedbackWidget } from "../components/feedback-widget";
import { feedbackWidget, widgetFor } from "../feedback.server";
import { useTranslation } from "../i18n";
import { identityOf } from "../identity.server";
import { ORGANISATIONS_PATH, organisationHomePath } from "../organisation";
import { organisationOf } from "../organisation.server";
import { organisationsOf } from "../organisation-api.server";
import { requireIdentity } from "../session.server";
import type { Route } from "./+types/shell";

// The signed-in shell, a layout route around one organisation's pages and
// `/settings`: a guest is sent through the sign-in and back. The tenant is the
// `:organisationId` of the URL; `/settings` has none (it is the viewer's).
export async function loader({ request, params }: Route.LoaderArgs) {
  const identity = await requireIdentity(request, identityOf);
  const organisations = await organisationsOf(request);
  const organisation = organisationOf(organisations, params.organisationId);
  // The widget's configuration reaches a signed-in session only, never a guest.
  return {
    identity,
    organisations,
    organisation: organisation ?? null,
    widget: widgetFor(feedbackWidget, identity),
  };
}

export default function Shell({ loaderData }: Route.ComponentProps) {
  const { identity, organisations, organisation, widget } = loaderData;
  const { t } = useTranslation();
  const items: MenuItem[] = [
    ...(organisation
      ? [
          {
            label: t("app.nav.home"),
            url: organisationHomePath(organisation.id),
            icon: "house",
          } satisfies MenuItem,
        ]
      : []),
    // Beside the switcher: the way to every organisation and to a new one.
    {
      label: t("app.nav.organisations"),
      url: ORGANISATIONS_PATH,
      icon: "building",
    },
    // The gear sits in the sidebar's footer dock, an icon with its label as tooltip.
    {
      label: t("app.nav.settings"),
      url: "/settings",
      icon: "gear",
      footer: true,
      display: "icon",
    },
  ];
  const options: WorkspaceOption[] = organisations.map((entry) => ({
    id: entry.id,
    name: entry.name,
    secondary: t(
      entry.role === "owner"
        ? "app.organisations.role.owner"
        : "app.organisations.role.member",
    ),
    href: organisationHomePath(entry.id),
  }));
  return (
    <ActivityLayout
      items={items}
      // In an organisation, the switcher replaces the app's logo and name at
      // the head of the sidebar and the phone's drawer. Settings has no
      // tenant, so the app's mark stays there.
      {...(organisation
        ? {
            workspace: {
              options,
              value: organisation.id,
              getHref: (option: WorkspaceOption) => option.href,
              linkComponent: AppLink,
              label: t("app.organisations.switcher"),
            },
          }
        : { logo: <BrandMark decorative />, name: t("app.name") })}
      // The header wears the sidebar's surface: one frame. It carries no
      // language picker (Settings has it) and no outlined button.
      header={{ surface: "sidebar" }}
      // From 1280px the sidebar, so the organisation switcher shows its icon and
      // its name (the rail keeps only the icon); the choice is remembered.
      navigation={{ desktop: "sidebar", persistKey: "navigation" }}
      avatar={<AccountControls identity={identity} />}
    >
      <Outlet />
      {widget && <FeedbackWidget src={widget.src} projectKey={widget.key} />}
    </ActivityLayout>
  );
}
