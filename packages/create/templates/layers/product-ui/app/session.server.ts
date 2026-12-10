import type { ClavixRoutes } from "@softistx/alxia-react-router/clavix";
import { data, redirect } from "react-router";
import type { Identity } from "./identity.server";

/** Where a signed-in visitor lands: the signed-in home. */
export const HOME_PATH = "/home";

type Identify = (request: Request) => Promise<Identity | null>;

/**
 * The landing is for visitors: a signed-in one goes to the app home. Returns
 * nothing for a guest, so the loader shows the page.
 */
export async function landingOf(
  request: Request,
  identify: Identify,
): Promise<void> {
  if (await identify(request)) throw redirect(HOME_PATH);
}

/**
 * The signed-in pages need an identity: a guest goes through the sign-in
 * (which sends them straight to Clavix) and comes back to `next`.
 */
export async function requireIdentity(
  request: Request,
  identify: Identify,
): Promise<Identity> {
  const identity = await identify(request);
  if (identity) return identity;
  const next = new URL(request.url).pathname;
  throw redirect(`/sign-in?next=${encodeURIComponent(next)}`);
}

type Deps = {
  clavix: Pick<ClavixRoutes, "landing">;
  /** AUTH_MOCK=1: nobody signs in at Clavix, so there is nothing to ask. */
  authMock: boolean;
};

/**
 * The sign-in page's data. Clavix is the only way in, so `landing` throws the
 * redirect straight to it unless the page has something to say: a sign-out
 * (`?signed-out=1`), an ended session (`?expired=1`) or a refused sign-in
 * (`?clavix-error=…`, with its support reference).
 */
export async function signInPage(request: Request, { clavix, authMock }: Deps) {
  if (authMock && !new URL(request.url).searchParams.has("signed-out")) {
    throw redirect(HOME_PATH);
  }
  const { headers, ...page } = await clavix.landing(request);
  return data(page, { headers });
}
