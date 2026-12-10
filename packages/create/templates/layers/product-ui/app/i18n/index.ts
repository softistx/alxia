import {
  createTranslator,
  createTypedTranslation,
  type FlatObject,
  resources as materialResources,
  mergeResources,
} from "@softistx/material/i18n";
import { resources as appResources } from "./resources";

export const resources = mergeResources(materialResources, appResources);
export type LocaleKey = keyof FlatObject<typeof resources.en, string>;
export const translate = createTranslator<LocaleKey>(resources);
export const useTranslation = createTypedTranslation<LocaleKey>(translate);

export type Language = "en" | "fr";

/** The language a request asks for (`Accept-Language`): French, else English. */
export function languageOf(request: Request): Language {
  const asked = request.headers.get("accept-language") ?? "";
  return /^\s*fr\b/i.test(asked) ? "fr" : "en";
}
