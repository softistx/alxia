import { useJsonFetcher } from "@softistx/alxia-react-router/errors";
import {
  AccountFrame,
  Button,
  LinkButton,
  TextField,
} from "@softistx/material/components";
import { redirect } from "react-router";
import { AccountControls } from "../components/account-controls";
import { AppLink } from "../components/app-link";
import { BrandMark } from "../components/brand-mark";
import { CREATE_ORGANISATION_MUTATION } from "../graphql/documents";
import { execute } from "../graphql.server";
import { translate, useTranslation } from "../i18n";
import { identityOf } from "../identity.server";
import { organisationHomePath } from "../organisation";
import { nameOf } from "../organisation.server";
import { requireIdentity } from "../session.server";
import type { Route } from "./+types/organisation-new";

export function meta({ matches }: Route.MetaArgs) {
  const language = matches[0]?.loaderData.language ?? "en";
  return [
    { title: translate("app.organisations.new.title", undefined, language) },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  return { identity: await requireIdentity(request, identityOf) };
}

// JSON only, from this site only: nameOf refuses a cross-site post. The new
// organisation opens at once, its viewer being its owner.
export async function action({ request }: Route.ActionArgs) {
  await requireIdentity(request, identityOf);
  const name = await nameOf(request);
  if (!name) return null;
  const { createOrganisation } = await execute(
    request,
    CREATE_ORGANISATION_MUTATION,
    { name },
  );
  return redirect(organisationHomePath(createOrganisation.id));
}

export default function NewOrganisation({ loaderData }: Route.ComponentProps) {
  const { identity } = loaderData;
  const { t } = useTranslation();
  const { post, busy } = useJsonFetcher<typeof action>();
  return (
    <AccountFrame
      title={t("app.organisations.new.title")}
      description={t("app.organisations.new.description")}
      width="md"
      backdrop={false}
      brand={
        <span className="flex items-center gap-2 font-semibold">
          <BrandMark decorative />
          {t("app.name")}
        </span>
      }
      account={<AccountControls identity={identity} />}
    >
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const name = String(
            new FormData(event.currentTarget).get("name") ?? "",
          );
          void post({ name });
        }}
      >
        <TextField
          name="name"
          label={t("app.organisations.new.name")}
          placeholder={t("app.organisations.new.placeholder")}
          maxLength={80}
          required
          autoFocus
        />
        <div className="flex justify-end gap-2">
          <LinkButton
            linkComponent={AppLink}
            to="/organisations"
            variant="tonal"
          >
            {t("app.organisations.new.cancel")}
          </LinkButton>
          <Button type="submit" loading={busy}>
            {t("app.organisations.new.submit")}
          </Button>
        </div>
      </form>
    </AccountFrame>
  );
}
