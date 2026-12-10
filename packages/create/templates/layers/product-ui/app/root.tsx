import { useNonce } from "@softistx/alxia-react-router/document";
import { IconSpritesProvider } from "@softistx/material/components";
import { I18nProvider } from "@softistx/material/i18n";
import {
  NxgtThemeProvider,
  THEME_PRESETS,
  themeBootScript,
} from "@softistx/material/themes";
import { useEffect, useRef, ViewTransition } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useRouteLoaderData,
} from "react-router";
import type { Route } from "./+types/root";
import {
  type Language,
  type LocaleKey,
  languageOf,
  resources,
  translate,
} from "./i18n";
import "./app.css";

export function loader({ request }: Route.LoaderArgs) {
  return { language: languageOf(request) };
}

function useLanguage(): Language {
  return useRouteLoaderData<typeof loader>("root")?.language ?? "en";
}

// Before the first paint: the theme and mode the visitor stored, else lavande
// in the system's light or dark. Every built-in theme is listed so the picker's
// choice survives a reload. Inline, so it carries the CSP nonce.
const BOOT_SCRIPT = themeBootScript({
  themes: THEME_PRESETS.map((theme) => theme.name),
  defaultTheme: "lavande",
});

// The language picker's choice, read back by `languageOf` on the server.
function rememberLanguage(language: string) {
  // biome-ignore lint/suspicious/noDocumentCookie: a plain first-party preference cookie; the Cookie Store API is not in every browser.
  document.cookie = `lang=${language}; path=/; max-age=31536000; samesite=lax`;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const nonce = useNonce();
  const language = useLanguage();
  return (
    <html lang={language} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script
          nonce={nonce}
          // biome-ignore lint/security/noDangerouslySetInnerHtml: a constant boot script, inline so it carries the CSP nonce.
          dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }}
        />
        <Meta />
        <Links nonce={nonce} />
      </head>
      <body>
        <I18nProvider
          defaultLanguage="en"
          initialLanguage={language}
          onLanguageChange={rememberLanguage}
          resources={resources}
        >
          <NxgtThemeProvider defaultTheme="lavande">
            {/* The sheets scripts/copy-icons.ts copies: same origin, so the CSP allows them. */}
            <IconSpritesProvider base="/assets/icons/sprites/" edition="free">
              {children}
            </IconSpritesProvider>
          </NxgtThemeProvider>
        </I18nProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  // One boundary for the pages: a navigation to another pathname
  // animates, while a fetcher's answer or a new ?q= updates in place.
  const { pathname } = useLocation();
  const shown = useRef(pathname);
  useEffect(() => {
    shown.current = pathname;
  }, [pathname]);
  return (
    <ViewTransition update={shown.current === pathname ? "none" : "auto"}>
      <Outlet />
    </ViewTransition>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const language = useLanguage();
  const t = (key: LocaleKey) => translate(key, undefined, language);
  let details = t("app.error.unexpected");
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    details =
      error.status === 404
        ? t("app.error.notFound")
        : error.statusText || details;
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="container mx-auto p-4 pt-16">
      <h1 className="text-2xl font-semibold">{t("app.error.title")}</h1>
      <p className="text-muted-foreground">{details}</p>
      {stack && (
        <pre className="w-full overflow-x-auto p-4">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
