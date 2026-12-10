import {
  createTranslator,
  createTypedTranslation,
  type FlatObject,
  resources as materialResources,
  mergeResources,
} from "@softistx/material/i18n";
import { resources as organisationResources } from "./organisations";
import { resources as appResources } from "./resources";

export const resources = mergeResources(
  mergeResources(materialResources, appResources),
  organisationResources,
);
export type LocaleKey = keyof FlatObject<typeof resources.en, string>;
export const translate = createTranslator<LocaleKey>(resources);
export const useTranslation = createTypedTranslation<LocaleKey>(translate);

export type Language = "en" | "fr";

/**
 * The language a request asks for: the `lang` cookie the language picker sets
 * (set by `language.server.ts`), else `Accept-Language` (French, else English).
 */
export function languageOf(request: Request): Language {
  const cookie = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)lang=(en|fr)(?:;|$)/)?.[1];
  if (cookie === "en" || cookie === "fr") return cookie;
  const asked = request.headers.get("accept-language") ?? "";
  return /^\s*fr\b/i.test(asked) ? "fr" : "en";
}
