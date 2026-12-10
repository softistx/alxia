import { AccountMenu } from "@softistx/material/components";
import { useRef, useState } from "react";
import { useTranslation } from "../i18n";
import type { Identity } from "../identity.server";

/**
 * The account menu with its sign-out, for the shell's header and the
 * organisation picker alike. A document request: the sign-out ends at Clavix,
 * not in the router.
 */
export function AccountControls({ identity }: { identity: Identity }) {
  const { t } = useTranslation();
  const form = useRef<HTMLFormElement>(null);
  const [signingOut, setSigningOut] = useState(false);
  return (
    <>
      <form ref={form} method="post" action="/sign-out" hidden />
      <AccountMenu
        name={identity.name}
        {...(identity.email ? { secondary: identity.email } : {})}
        {...(identity.picture ? { src: identity.picture } : {})}
        items={[
          { label: t("app.nav.settings"), url: "/settings", icon: "gear" },
        ]}
        onSignOut={() => {
          setSigningOut(true);
          form.current?.requestSubmit();
        }}
        signingOut={signingOut}
      />
    </>
  );
}
