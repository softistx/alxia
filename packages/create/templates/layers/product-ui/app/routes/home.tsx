import { useJsonFetcher } from "@softistx/alxia-react-router/errors";
import {
  ActivityContent,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  TextField,
} from "@softistx/material/components";
import { ADD_NOTE_MUTATION, HOME_QUERY } from "../graphql/documents";
import { execute } from "../graphql.server";
import { translate, useTranslation } from "../i18n";
import { identityOf } from "../identity.server";
import { noteOf } from "../note.server";
import { requireIdentity } from "../session.server";
import type { Route } from "./+types/home";

export function meta({ matches }: Route.MetaArgs) {
  const language = matches[0]?.loaderData.language ?? "en";
  return [{ title: translate("app.home.title", undefined, language) }];
}

// The signed-in home: a guest is sent through the sign-in and back here. It
// reads the API as the user (a DPoP-bound call, see graphql.server.ts). The
// shell around it (menu, header, account) is `routes/shell.tsx`.
export async function loader({ request }: Route.LoaderArgs) {
  const identity = await requireIdentity(request, identityOf);
  const { notes } = await execute(request, HOME_QUERY);
  return { identity, notes };
}

export async function action({ request }: Route.ActionArgs) {
  // JSON only, from this site only: noteOf refuses a cross-site post.
  const text = await noteOf(request);
  if (text) await execute(request, ADD_NOTE_MUTATION, { text });
  return null;
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { identity, notes } = loaderData;
  const { t } = useTranslation();
  const { post, busy } = useJsonFetcher<typeof action>();
  return (
    <ActivityContent
      title={t("app.home.title")}
      subtitle={t("app.home.signedIn", { name: identity.name })}
      headerTone="tint"
      titleSize="headline"
    >
      <div className="grid gap-6">
        <Card>
          <CardContent>
            <form
              className="flex items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const text = String(new FormData(form).get("text") ?? "");
                void post({ text }).then(() => form.reset());
              }}
            >
              <div className="flex-1">
                <TextField
                  name="text"
                  label={t("app.note.label")}
                  placeholder={t("app.note.placeholder")}
                  required
                />
              </div>
              <Button type="submit" loading={busy}>
                {t("app.note.add")}
              </Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("app.home.notes")}</CardTitle>
          </CardHeader>
          <CardContent>
            {notes.length === 0 ? (
              <CardDescription>{t("app.home.empty")}</CardDescription>
            ) : (
              <ul className="flex flex-col gap-2">
                {notes.map((note) => (
                  <li key={note.id}>
                    {note.text}{" "}
                    <span className="text-muted-foreground">
                      {t("app.home.by", { name: note.author.name })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </ActivityContent>
  );
}
