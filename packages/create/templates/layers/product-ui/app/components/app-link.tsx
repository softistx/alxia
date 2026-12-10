import {
  RouterLink,
  type RouterLinkProps,
} from "@softistx/alxia-react-router/link";

/**
 * The link the material frames render with: React Router's, except for the
 * sign-in start (`/auth/*`), which redirects to Clavix and so needs a
 * document request, never a client-side navigation.
 */
export function AppLink(props: RouterLinkProps) {
  const to = props.to ?? props.href;
  const document = typeof to === "string" && to.startsWith("/auth/");
  return (
    <RouterLink {...props} reloadDocument={props.reloadDocument ?? document} />
  );
}
