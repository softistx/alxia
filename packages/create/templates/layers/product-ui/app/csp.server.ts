import { NONCE, pageHeaders } from "@softistx/alxia-secure-headers";
import type { FeedbackWidget } from "./feedback.server";

/**
 * The page policy's changes for this product. `pageHeaders` already holds
 * `worker-src 'self'` and `manifest-src 'self'` (the worker and the manifest
 * are this site's own). The widget's origin is added to `script-src` and
 * `connect-src` only when the widget is on, derived from its URL. The Clavix
 * issuer's origin is added to `form-action` whenever it is set: Sign out is a
 * form POST whose answer redirects to Clavix's end-session endpoint, and a
 * browser checks that redirect against `form-action` too.
 */
export function directivesOf(
  widget: FeedbackWidget | null,
  issuer: string | null = null,
) {
  return {
    ...(widget !== null && {
      "script-src": ["'self'", NONCE, "'strict-dynamic'", widget.origin],
      "connect-src": ["'self'", widget.origin],
    }),
    ...(issuer && { "form-action": ["'self'", new URL(issuer).origin] }),
  };
}

/** The pages' headers: a nonce-based Content-Security-Policy, HSTS in production. */
export function pageHeadersOf(
  production: boolean,
  widget: FeedbackWidget | null,
  issuer: string | null = null,
) {
  return pageHeaders({
    https: production,
    directives: directivesOf(widget, issuer),
  });
}
