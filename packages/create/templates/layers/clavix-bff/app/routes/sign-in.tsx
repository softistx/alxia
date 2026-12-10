import {
  clavixMessages,
  clavixNoticeText,
  clavixToneOf,
} from "@softistx/alxia-react-router/clavix";
import { data } from "react-router";
import { clavix } from "../clavix.server";
import type { Route } from "./+types/sign-in";

// Plain-template styling: a material UI (the product) overrides this file and must not copy its palette classes.
export function meta({}: Route.MetaArgs) {
  return [{ title: "Sign in" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  // Clavix is the only way in: this throws the redirect straight to it unless
  // the page has something to say (signed out, session ended, refused).
  const { headers, ...page } = await clavix.landing(request);
  return data(page, { headers });
}

const TONES = {
  error: "border-red-300 bg-red-50 text-red-900",
  warning: "border-amber-300 bg-amber-50 text-amber-900",
  info: "border-sky-300 bg-sky-50 text-sky-900",
} as const;

export default function SignIn({ loaderData }: Route.ComponentProps) {
  const { notice, startHref, endSessionUrl } = loaderData;
  const words = clavixMessages.en;
  const said = notice ? clavixNoticeText(notice, words) : null;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      {notice && said ? (
        <div
          role={clavixToneOf(notice) === "info" ? "status" : "alert"}
          className={`space-y-1 rounded-lg border p-4 text-sm ${TONES[clavixToneOf(notice)]}`}
        >
          <p>{said.text}</p>
          {said.reference ? (
            <p className="font-mono">{said.reference}</p>
          ) : null}
        </div>
      ) : null}
      <a
        href={startHref}
        className="rounded-lg bg-blue-600 px-4 py-2 text-center font-medium text-white hover:bg-blue-700"
      >
        {words.continue}
      </a>
      {endSessionUrl ? (
        <a href={endSessionUrl} className="text-center text-sm underline">
          {words.signOutOfProvider}
        </a>
      ) : null}
    </main>
  );
}
