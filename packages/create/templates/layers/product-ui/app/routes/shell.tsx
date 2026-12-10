import {
  AccountMenu,
  ActivityLayout,
  type MenuItem,
} from "@softistx/material/components";
import { useRef, useState } from "react";
import { Outlet } from "react-router";
import { BrandMark } from "../components/brand-mark";
import { FeedbackWidget } from "../components/feedback-widget";
import { feedbackWidget, widgetFor } from "../feedback.server";
import { useTranslation } from "../i18n";
import { identityOf } from "../identity.server";
import { requireIdentity } from "../session.server";
import type { Route } from "./+types/shell";

// The signed-in shell, a layout route around `/home` and `/settings`: a guest
// is sent through the sign-in and back. Its children read their own data.
export async function loader({ request }: Route.LoaderArgs) {
  const identity = await requireIdentity(request, identityOf);
  // The widget's configuration reaches a signed-in session only, never a guest.
  return { identity, widget: widgetFor(feedbackWidget, identity) };
}

export default function Shell({ loaderData }: Route.ComponentProps) {
  const { identity, widget } = loaderData;
  const { t } = useTranslation();
  const signOutForm = useRef<HTMLFormElement>(null);
  const [signingOut, setSigningOut] = useState(false);
  const items: MenuItem[] = [
    { label: t("app.nav.home"), url: "/home", icon: "house" },
    // The gear sits in the sidebar's footer dock, an icon with its label as tooltip.
    {
      label: t("app.nav.settings"),
      url: "/settings",
      icon: "gear",
      footer: true,
      display: "icon",
    },
  ];
  return (
    <ActivityLayout
      items={items}
      logo={<BrandMark decorative />}
      name={t("app.name")}
      // The header wears the sidebar's surface: one frame. It carries no
      // language picker (Settings has it) and no outlined button.
      header={{ surface: "sidebar" }}
      avatar={
        <AccountMenu
          name={identity.name}
          {...(identity.email ? { secondary: identity.email } : {})}
          {...(identity.picture ? { src: identity.picture } : {})}
          items={[
            { label: t("app.nav.settings"), url: "/settings", icon: "gear" },
          ]}
          // A document request: the sign-out ends at Clavix, not in the router.
          onSignOut={() => {
            setSigningOut(true);
            signOutForm.current?.requestSubmit();
          }}
          signingOut={signingOut}
        />
      }
    >
      <form ref={signOutForm} method="post" action="/sign-out" hidden />
      <Outlet />
      {widget && <FeedbackWidget src={widget.src} projectKey={widget.key} />}
    </ActivityLayout>
  );
}
