/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { createClavix } from "./clavix-config.server";
import { APP, ENV, fakeIssuer } from "./clavix-test-issuer";
import type { Identity } from "./identity.server";
import { landingOf, requireIdentity, signInPage } from "./session.server";

const get = (path: string) => new Request(`${APP}${path}`);
const ada: Identity = {
  id: "ada",
  name: "Ada",
  email: "ada@example.test",
  picture: null,
};
const guest = async () => null;
const signedIn = async () => ada;

/** What a loader throws: a redirect's location. */
async function locationOf(run: () => Promise<unknown>) {
  try {
    await run();
  } catch (thrown) {
    if (thrown instanceof Response) return thrown.headers.get("location");
    throw thrown;
  }
  return null;
}

const clavix = () =>
  createClavix({ secure: true, env: ENV, fetch: fakeIssuer().fetcher });

describe("the landing", () => {
  test("shows to a guest", async () => {
    expect(await locationOf(() => landingOf(get("/"), guest))).toBeNull();
  });

  test("sends a signed-in visitor to the app home", async () => {
    expect(await locationOf(() => landingOf(get("/"), signedIn))).toBe("/home");
  });
});

describe("the signed-in pages", () => {
  test("give the identity of a signed-in visitor", async () => {
    expect(await requireIdentity(get("/home"), signedIn)).toBe(ada);
  });

  test("send a guest through the sign-in, then back", async () => {
    expect(await locationOf(() => requireIdentity(get("/home"), guest))).toBe(
      "/sign-in?next=%2Fhome",
    );
  });
});

describe("the sign-in page", () => {
  const page = async (path: string, authMock = false) => {
    const result = await signInPage(get(path), {
      clavix: clavix(),
      authMock,
    }).catch((thrown: unknown) => {
      if (thrown instanceof Response) return thrown;
      throw thrown;
    });
    return result instanceof Response
      ? { redirect: result.headers.get("location"), page: null }
      : { redirect: null, page: result.data };
  };

  test("goes straight to Clavix when there is nothing to say", async () => {
    const { redirect } = await page("/sign-in?next=/home");
    expect(redirect).toBe(`/auth/clavix?next=${encodeURIComponent("/home")}`);
  });

  test("shows after a sign-out, with the link that also ends the Clavix session", async () => {
    const { page: shown } = await page("/sign-in?signed-out=1");
    expect(shown?.notice).toEqual({ kind: "signed-out" });
    expect(shown?.endSessionUrl).toBeString();
  });

  test("shows an ended session", async () => {
    const { page: shown } = await page("/sign-in?expired=1");
    expect(shown?.notice).toEqual({ kind: "session-expired" });
  });

  test("shows a refused sign-in with its support reference", async () => {
    const { page: shown } = await page(
      "/sign-in?clavix-error=provider&ref=ABCD-1234",
    );
    expect(shown?.notice?.kind).toBe("provider");
    expect(JSON.stringify(shown?.notice)).toContain("ABCD-1234");
  });

  test("with AUTH_MOCK=1 there is nobody to sign in at: the home", async () => {
    expect((await page("/sign-in", true)).redirect).toBe("/home");
  });
});
