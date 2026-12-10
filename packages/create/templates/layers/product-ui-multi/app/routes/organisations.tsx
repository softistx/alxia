import {
  AccountFrame,
  LinkButton,
  type WorkspaceOption,
  WorkspacePicker,
} from "@softistx/material/components";
import { AccountControls } from "../components/account-controls";
import { AppLink } from "../components/app-link";
import { BrandMark } from "../components/brand-mark";
import { translate, useTranslation } from "../i18n";
import { identityOf } from "../identity.server";
import { organisationHomePath } from "../organisation";
import { organisationsOf } from "../organisation-api.server";
import { requireIdentity } from "../session.server";
import type { Route } from "./+types/organisations";

export function meta({ matches }: Route.MetaArgs) {
  const language = matches[0]?.loaderData.language ?? "en";
  return [{ title: translate("app.organisations.title", undefined, language) }];
}

// Before the shell: the viewer's organisations, to choose the one to work in
// (a card per organisation, a link to its home), and the way to create one.
export async function loader({ request }: Route.LoaderArgs) {
  const identity = await requireIdentity(request, identityOf);
  return { identity, organisations: await organisationsOf(request) };
}

export default function Organisations({ loaderData }: Route.ComponentProps) {
  const { identity, organisations } = loaderData;
  const { t } = useTranslation();
  const roleLabel = (role: string) =>
    t(
      role === "owner"
        ? "app.organisations.role.owner"
        : "app.organisations.role.member",
    );
  const options: WorkspaceOption[] = organisations.map((organisation) => ({
    id: organisation.id,
    name: organisation.name,
    secondary: roleLabel(organisation.role),
    href: organisationHomePath(organisation.id),
  }));
  const add = (
    <LinkButton
      linkComponent={AppLink}
      to="/organisations/new"
      variant={organisations.length === 0 ? "filled" : "tonal"}
    >
      {t("app.organisations.add")}
    </LinkButton>
  );
  return (
    <AccountFrame
      title={t("app.organisations.title")}
      description={t("app.organisations.description")}
      width="lg"
      backdrop={false}
      brand={
        <span className="flex items-center gap-2 font-semibold">
          <BrandMark decorative />
          {t("app.name")}
        </span>
      }
      account={<AccountControls identity={identity} />}
    >
      <div className="grid gap-6">
        <WorkspacePicker
          options={options}
          linkComponent={AppLink}
          label={t("app.organisations.label")}
          empty={t("app.organisations.empty")}
          emptyAction={add}
        />
        {organisations.length > 0 && <div className="flex">{add}</div>}
      </div>
    </AccountFrame>
  );
}
