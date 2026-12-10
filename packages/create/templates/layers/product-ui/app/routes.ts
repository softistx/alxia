import {
  index,
  layout,
  type RouteConfig,
  route,
} from "@react-router/dev/routes";

// Paths are English, whatever the language of the page. The signed-in shell
// (`routes/shell.tsx`) wraps `home` and `settings`; add the app's own signed-in
// routes as its children.
export default [
  index("routes/landing.tsx"),
  layout("routes/shell.tsx", [
    route("home", "routes/home.tsx"),
    route("settings", "routes/settings.tsx"),
  ]),
  route("sign-in", "routes/sign-in.tsx"),
  route("terms", "routes/terms.tsx"),
  route("privacy", "routes/privacy.tsx"),
  route("auth/clavix", "routes/auth/clavix-start.ts"),
  route("auth/clavix/callback", "routes/auth/clavix-callback.ts"),
  route("language", "routes/language.ts"),
  route("sign-out", "routes/auth/sign-out.ts"),
  route("media/accounts/:accountId/picture", "routes/media-account-picture.ts"),
] satisfies RouteConfig;
