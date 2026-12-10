import { defineMiddleware } from "@softistx/alxia";

type Source = Readonly<Record<string, string | undefined>>;

// A development seam: with AUTH_MOCK=1 the API takes the caller's word for who
// it is (the `x-mock-user` header), so the UI can be built with no Clavix
// tenant to sign in against. It authenticates everyone, so the process refuses
// to start with it and NODE_ENV=production, and the check runs at import.
export function authMockOf(
  source: Source = Bun.env,
  warn: (message: string) => void = console.warn,
): boolean {
  if (source["AUTH_MOCK"] !== "1") return false;
  if (source["NODE_ENV"] === "production") {
    throw new Error(
      "AUTH_MOCK=1 authenticates every request: it is a development seam and is refused with NODE_ENV=production.",
    );
  }
  warn(
    "AUTH_MOCK=1: every request is trusted as the user its x-mock-user header names. Development only.",
  );
  return true;
}

export const authMock = authMockOf();

// The middleware that stands in for `resource.viewer`: `viewer` is the user
// the header names (created on first sight), or null without it.
export function mockViewer<Viewer>(viewerOf: (id: string) => Viewer) {
  return defineMiddleware(({ request }, next) => {
    const id = request.headers.get("x-mock-user");
    return next({ viewer: id ? viewerOf(id) : null });
  });
}
