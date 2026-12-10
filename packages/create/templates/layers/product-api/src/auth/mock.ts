import { defineMiddleware } from "@softistx/alxia";
import type { ClavixViewerMiddleware } from "@softistx/alxia-clavix";

type Source = Readonly<Record<string, string | undefined>>;

const MOCK_ENVIRONMENTS = ["development", "test"];

// A development seam: with AUTH_MOCK=1 the API takes the caller's word for who
// it is (the `x-mock-user` header), so the UI can be built with no Clavix
// tenant to sign in against. It authenticates everyone, so the process refuses
// to start with it unless NODE_ENV is
// development or test (unset included), and the check runs at import.
export function authMockOf(
  source: Source = Bun.env,
  warn: (message: string) => void = console.warn,
): boolean {
  if (source["AUTH_MOCK"] !== "1") return false;
  if (!MOCK_ENVIRONMENTS.includes(source["NODE_ENV"] ?? "")) {
    throw new Error(
      "AUTH_MOCK=1 authenticates every request: it is a development seam and is refused unless NODE_ENV is development or test.",
    );
  }
  warn(
    "AUTH_MOCK=1: every request is trusted as the user its x-mock-user header names. Development only.",
  );
  return true;
}

export const authMock = authMockOf();

// The middleware that stands in for `resource.viewer`, typed as the same
// `ClavixViewerMiddleware`: `viewer` is the user the header names (created on
// first sight), or null without it.
export function mockViewer<Viewer>(
  viewerOf: (id: string) => Viewer,
): ClavixViewerMiddleware<Viewer> {
  return defineMiddleware(async ({ request }, next) => {
    const id = request.headers.get("x-mock-user");
    return next({ viewer: id ? viewerOf(id) : null });
  });
}
