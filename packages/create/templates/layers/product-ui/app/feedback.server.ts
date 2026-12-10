type Source = Readonly<Record<string, string | undefined>>;

/** The feedback widget's loader script and the project it reports to. */
export type FeedbackWidget = {
  /** The script's URL, as given in `FEEDBACK_WIDGET_SRC`. */
  src: string;
  /** The project key, as given in `FEEDBACK_WIDGET_KEY`. A public key: the widget sends it from the browser. */
  key: string;
  /** The script's origin, derived from `src`: what the CSP allows, and nothing else. */
  origin: string;
};

/** The two variables, trimmed; an empty one counts as unset (a compose file passes `${X:-}`). */
function setting(env: Source, name: string): string | undefined {
  const value = env[name]?.trim();
  return value ? value : undefined;
}

/**
 * The feedback widget's configuration, or null: the widget is **off unless
 * both** `FEEDBACK_WIDGET_SRC` and `FEEDBACK_WIDGET_KEY` are set. A script URL
 * that is not `https` (`http` only on localhost, outside production) is a
 * start-up error naming the variable, never its value.
 */
export function feedbackOf(env: Source = process.env): FeedbackWidget | null {
  const src = setting(env, "FEEDBACK_WIDGET_SRC");
  const key = setting(env, "FEEDBACK_WIDGET_KEY");
  if (src === undefined || key === undefined) return null;
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    throw new Error("FEEDBACK_WIDGET_SRC must be an absolute URL.");
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  const secure =
    url.protocol === "https:" ||
    (url.protocol === "http:" && local && env["NODE_ENV"] !== "production");
  if (!secure) {
    throw new Error(
      "FEEDBACK_WIDGET_SRC must be an https URL (http is allowed on localhost outside production).",
    );
  }
  return { src: url.href, key, origin: url.origin };
}

/** A startup warning when only one of the two variables is set (the widget stays off), else null. */
export function feedbackWarning(env: Source = process.env): string | null {
  const src = setting(env, "FEEDBACK_WIDGET_SRC");
  const key = setting(env, "FEEDBACK_WIDGET_KEY");
  if ((src === undefined) === (key === undefined)) return null;
  const missing =
    src === undefined ? "FEEDBACK_WIDGET_SRC" : "FEEDBACK_WIDGET_KEY";
  return `feedback widget off: ${missing} is not set (both FEEDBACK_WIDGET_SRC and FEEDBACK_WIDGET_KEY are needed).`;
}

/**
 * What the signed-in shell's loader hands the page: the widget's
 * configuration for a signed-in session, null for a visitor or when the widget
 * is off. A public or auth page has no loader that calls this, so it never
 * loads the widget.
 */
export function widgetFor(
  widget: FeedbackWidget | null,
  identity: { id: string } | null,
): Pick<FeedbackWidget, "src" | "key"> | null {
  if (widget === null || identity === null) return null;
  return { src: widget.src, key: widget.key };
}

/** The widget's configuration for this process, read once from the environment. */
export const feedbackWidget = feedbackOf();
