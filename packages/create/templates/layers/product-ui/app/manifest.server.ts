import {
  MANIFEST_HEADERS,
  manifestLanguage,
  webAppManifest,
} from "@softistx/alxia-react-router/pwa";
import type { Language } from "./i18n";
import { translate } from "./i18n";
import { BACKGROUND_COLOR, MANIFEST_LANGUAGES, THEME_COLOR } from "./pwa";

/**
 * The manifest's language: `?lang=` (the page names it, since a browser
 * fetches the manifest without cookies), else the request's Accept-Language,
 * never the cookie (the answer varies on Accept-Language only).
 */
export function manifestLanguageOf(request: Request): Language {
  const asked = request.headers.get("accept-language") ?? "";
  const fallback: Language = /^\s*fr\b/i.test(asked) ? "fr" : "en";
  return manifestLanguage(new URL(request.url), MANIFEST_LANGUAGES, fallback);
}

/** `GET /manifest.webmanifest`: the product's name and description in the visitor's language. */
export function manifestResponse(request: Request): Response {
  const lang = manifestLanguageOf(request);
  const manifest = webAppManifest({
    name: translate("app.name", undefined, lang),
    description: translate("app.pwa.description", undefined, lang),
    lang,
    themeColor: THEME_COLOR,
    backgroundColor: BACKGROUND_COLOR,
    categories: ["productivity"],
  });
  return new Response(JSON.stringify(manifest), {
    status: 200,
    headers: MANIFEST_HEADERS,
  });
}
