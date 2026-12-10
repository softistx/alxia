import { index, type RouteConfig, route } from "@react-router/dev/routes";

// Paths are English, whatever the language of the page. The public pages
// (landing, legal) and the signed-in shell are added around these.
export default [
  index("routes/home.tsx"),
  route("sign-in", "routes/sign-in.tsx"),
  route("auth/clavix", "routes/auth/clavix-start.ts"),
  route("auth/clavix/callback", "routes/auth/clavix-callback.ts"),
  route("sign-out", "routes/auth/sign-out.ts"),
  route("media/accounts/:accountId/picture", "routes/media-account-picture.ts"),
] satisfies RouteConfig;
