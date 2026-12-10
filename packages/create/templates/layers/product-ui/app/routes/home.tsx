import { useJsonFetcher } from "@softistx/alxia-react-router/errors";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LinkButton,
  TextField,
} from "@softistx/material/components";
import { Form } from "react-router";
import { ADD_NOTE_MUTATION, HOME_QUERY } from "../graphql/documents";
import { execute } from "../graphql.server";
import { translate, useTranslation } from "../i18n";
import { identityOf } from "../identity.server";
import { noteOf } from "../note.server";
import type { Route } from "./+types/home";

export function meta({ matches }: Route.MetaArgs) {
  const language = matches[0]?.loaderData.language ?? "en";
  return [{ title: translate("app.name", undefined, language) }];
}

// The page is public. Signed out it only invites to sign in; signed in it
// reads the API as the user (a DPoP-bound call, see graphql.server.ts).
export async function loader({ request }: Route.LoaderArgs) {
  const identity = await identityOf(request);
  if (!identity) return { identity: null, notes: [] };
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
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-4 pt-12">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t("app.home.title")}</h1>
        {identity ? (
          <Form method="post" action="/sign-out">
            <Button type="submit" variant="tonal">
              {t("app.signOut")}
            </Button>
          </Form>
        ) : (
          <LinkButton to="/sign-in" reloadDocument variant="filled">
            {t("app.signIn")}
          </LinkButton>
        )}
      </header>
      {identity ? (
        <>
          <p>{t("app.home.signedIn", { name: identity.name })}</p>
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
        </>
      ) : (
        <p className="text-muted-foreground">{t("app.home.lead")}</p>
      )}
    </main>
  );
}
