import {
  index,
  layout,
  type RouteConfig,
  route,
} from "@react-router/dev/routes";

// Paths are English, whatever the language of the page. The tenant is its id,
// never a slug: `/organisations/:organisationId/*`. `/home` is the signed-in
// entry (a redirect, no page); `/organisations` and `/organisations/new` are
// the picker and the creation form, before the shell. The shell
// (`routes/shell.tsx`) wraps one organisation's pages and `settings`: add the
// app's own signed-in routes as children of `organisations/:organisationId`.
export default [
  index("routes/landing.tsx"),
  route("home", "routes/entry.ts"),
  route("organisations", "routes/organisations.tsx"),
  route("organisations/new", "routes/organisation-new.tsx"),
  layout("routes/shell.tsx", [
    route("organisations/:organisationId/home", "routes/organisation-home.tsx"),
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
