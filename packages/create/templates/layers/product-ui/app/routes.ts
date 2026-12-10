import { index, type RouteConfig, route } from "@react-router/dev/routes";

// Paths are English, whatever the language of the page. The signed-in shell
// is added around `home`.
export default [
  index("routes/landing.tsx"),
  route("home", "routes/home.tsx"),
  route("sign-in", "routes/sign-in.tsx"),
  route("terms", "routes/terms.tsx"),
  route("privacy", "routes/privacy.tsx"),
  route("auth/clavix", "routes/auth/clavix-start.ts"),
  route("auth/clavix/callback", "routes/auth/clavix-callback.ts"),
  route("sign-out", "routes/auth/sign-out.ts"),
  route("media/accounts/:accountId/picture", "routes/media-account-picture.ts"),
] satisfies RouteConfig;
