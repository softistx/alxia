import { data } from "react-router";
import type { Language } from "./i18n";
import { json } from "./note.server";

const YEAR = 60 * 60 * 24 * 365;

/** The `Set-Cookie` value that keeps the visitor's language (read by `languageOf`). */
export function languageCookie(language: Language, secure: boolean): string {
  return `lang=${language}; Path=/; Max-Age=${YEAR}; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** The language posted as `{ language }`, or null when it is not a shipped one. */
export async function postedLanguage(
  request: Request,
): Promise<Language | null> {
  const body = await json.readJson(request);
  const language = (body as { language?: unknown } | null)?.language;
  return language === "en" || language === "fr" ? language : null;
}

/**
 * The language picker's action: JSON only, from this site only (a cross-site
 * post is refused by `json.readJson`). The cookie is set here, on the server;
 * the page's loaders then revalidate and the page renders in that language.
 */
export async function setLanguage(
  request: Request,
  env: Record<string, string | undefined> = process.env,
) {
  const language = await postedLanguage(request);
  if (!language) throw data({ error: "unsupported language" }, { status: 400 });
  return data(null, {
    headers: {
      "Set-Cookie": languageCookie(language, env["NODE_ENV"] === "production"),
    },
  });
}
