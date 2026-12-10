import { jsonActions } from "@softistx/alxia-react-router/errors";

// Every action of the app reads its body through this: JSON only, and only
// from this site (a cross-site or non-JSON post is a 403 or a 415). APP_ORIGIN
// is the origin the browser sees, right behind a TLS-terminating proxy.
export const json = jsonActions({ origin: () => process.env["APP_ORIGIN"] });

/** The note's text posted as `{ text }`, trimmed; empty when there is none. */
export async function noteOf(request: Request): Promise<string> {
  const body = await json.readJson(request);
  const text = (body as { text?: unknown } | null)?.text;
  return typeof text === "string" ? text.trim() : "";
}
