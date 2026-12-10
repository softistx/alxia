import { NONCE, pageHeaders } from "@softistx/alxia-secure-headers";
import type { FeedbackWidget } from "./feedback.server";

/**
 * The page policy's changes for this product. `pageHeaders` already holds
 * `worker-src 'self'` and `manifest-src 'self'` (the worker and the manifest
 * are this site's own); the widget's origin is added to `script-src` and
 * `connect-src` only when the widget is on, derived from its URL.
 */
export function directivesOf(widget: FeedbackWidget | null) {
  if (widget === null) return {};
  return {
    "script-src": ["'self'", NONCE, "'strict-dynamic'", widget.origin],
    "connect-src": ["'self'", widget.origin],
  };
}

/** The pages' headers: a nonce-based Content-Security-Policy, HSTS in production. */
export function pageHeadersOf(
  production: boolean,
  widget: FeedbackWidget | null,
) {
  return pageHeaders({ https: production, directives: directivesOf(widget) });
}
