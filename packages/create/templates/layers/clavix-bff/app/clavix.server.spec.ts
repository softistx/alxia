/// <reference types="bun" />

import { describe, expect, test } from "bun:test";
import { OidcError } from "@softistx/alxia-react-router/oidc";
import {
  accountPictureLoader,
  createClavix,
  outageAnswer,
} from "./clavix-config.server";
import {
  API,
  APP,
  cookiesOf,
  ENV,
  fakeIssuer,
  ISSUER,
} from "./clavix-test-issuer";

const get = (path: string, init?: RequestInit) =>
  new Request(`${APP}${path}`, init);

function setup() {
  const issuer = fakeIssuer();
  const clavix = createClavix({
    secure: true,
    env: ENV,
    fetch: issuer.fetcher,
  });
  return { issuer, clavix };
}

/** Starts a sign-in and finishes it: the session cookie. */
async function signIn(s: ReturnType<typeof setup>, next = "/notes") {
  const start = await s.clavix.routes.start.loader({
    request: get(`/auth/clavix?next=${encodeURIComponent(next)}`),
  });
  const state = s.issuer.pushed.at(-1)?.get("state");
  const done = await s.clavix.routes.callback.loader({
    request: get(`/auth/clavix/callback?code=abc&state=${state}`, {
      headers: { cookie: cookiesOf(start) },
    }),
  });
  return { start, done, cookie: cookiesOf(done) };
}

/** What `landing` throws, or gives. */
const landed = (clavix: ReturnType<typeof setup>["clavix"], request: Request) =>
  clavix.landing(request).then(
    (page) => ({ page, redirect: null }),
    (thrown: unknown) => {
      if (!(thrown instanceof Response)) throw thrown;
      return { page: null, redirect: thrown.headers.get("location") };
    },
  );

describe("the sign-in", () => {
  test("starts with a pushed request, then the issuer's authorize page", async () => {
    const s = setup();
    const response = await s.clavix.routes.start.loader({
      request: get("/auth/clavix?next=/notes"),
    });
    expect(response.status).toBe(302);
    const target = new URL(response.headers.get("location") as string);
    expect(target.origin + target.pathname).toBe(`${ISSUER}/authorize`);
    expect(target.searchParams.get("request_uri")).toBe("urn:par:abc");
    const pushed = s.issuer.pushed.at(-1);
    expect(pushed?.get("client_id")).toBe("app");
    expect(pushed?.get("code_challenge_method")).toBe("S256");
    expect(pushed?.get("scope")).toContain("notes");
    expect(pushed?.get("redirect_uri")).toBe(`${APP}/auth/clavix/callback`);
  });

  test("the callback seals a session cookie and goes where the visitor was going", async () => {
    const s = setup();
    const { done, cookie } = await signIn(s);
    expect(done.status).toBe(302);
    expect(done.headers.get("location")).toBe("/notes");
    expect(cookie).toStartWith("__Host-clavix=");
    expect(
      (await s.clavix.userOf(get("/", { headers: { cookie } })))?.claims.sub,
    ).toBe("user-1");
  });
});

describe("the sign-in page", () => {
  test("goes straight to Clavix for a visitor with nothing to be told", async () => {
    const { clavix } = setup();
    const { redirect } = await landed(clavix, get("/sign-in?next=/notes"));
    expect(redirect).toBe(`/auth/clavix?next=${encodeURIComponent("/notes")}`);
  });

  test("sends a signed-in visitor on to where they were going", async () => {
    const s = setup();
    const { cookie } = await signIn(s);
    const { redirect } = await landed(
      s.clavix,
      get("/sign-in?next=/notes", { headers: { cookie } }),
    );
    expect(redirect).toBe("/notes");
  });

  test("shows after a sign-out, with the link that also ends the Clavix session", async () => {
    const s = setup();
    const { cookie } = await signIn(s);
    const out = await s.clavix.routes.signOut.action({
      request: get("/sign-out", {
        method: "POST",
        headers: { cookie, origin: APP },
      }),
    });
    expect(out.status).toBe(302);
    const logout = new URL(out.headers.get("location") as string);
    expect(logout.origin + logout.pathname).toBe(`${ISSUER}/logout`);
    expect(logout.searchParams.get("post_logout_redirect_uri")).toBe(
      `${APP}/sign-in`,
    );
    expect(out.headers.getSetCookie().join("\n")).toContain(
      "__Host-clavix=; Max-Age=0",
    );

    const { page } = await landed(s.clavix, get("/sign-in?signed-out=1"));
    expect(page?.notice).toEqual({ kind: "signed-out" });
    expect(page?.endSessionUrl).toStartWith(`${ISSUER}/end-session?`);
  });

  test("shows an ended session and a refused sign-in with its reference", async () => {
    const { clavix } = setup();
    const ended = await landed(clavix, get("/sign-in?expired=1"));
    expect(ended.page?.notice).toEqual({ kind: "session-expired" });
    const refused = await landed(
      clavix,
      get("/sign-in?clavix-error=provider&ref=ABCD-EFGH"),
    );
    expect(refused.page?.notice).toMatchObject({
      kind: "provider",
      reference: "ABCD-EFGH",
    });
  });
});

describe("a cross-site sign-out", () => {
  test("is refused", async () => {
    const { clavix } = setup();
    await expect(
      clavix.routes.signOut.action({
        request: get("/sign-out", {
          method: "POST",
          headers: { origin: "https://evil.test" },
        }),
      }),
    ).rejects.toBeDefined();
  });
});

describe("the account picture", () => {
  test("is relayed with the user's DPoP token, and a visitor with no session gets a 401", async () => {
    const s = setup();
    const loader = accountPictureLoader(s.clavix);
    const anonymous = await loader({
      request: get("/media/accounts/u1/picture?v=1"),
      params: { accountId: "u1" },
    });
    expect(anonymous.status).toBe(401);
    expect(s.issuer.apiCalls).toEqual([]);

    const { cookie } = await signIn(s);
    const response = await loader({
      request: get("/media/accounts/u1/picture?v=1", { headers: { cookie } }),
      params: { accountId: "u1" },
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("png");
    expect(s.issuer.apiCalls.at(-1)).toEqual({
      url: `${API}/media/accounts/u1/picture?v=1`,
      authorization: "DPoP access-1",
    });
  });
});

describe("a Clavix outage", () => {
  const failure = (transient: boolean) =>
    new OidcError("refresh-failed", "no answer", undefined, { transient });

  test("is a 503, and a refusal or another error is left alone", () => {
    expect(outageAnswer(failure(true))?.status).toBe(503);
    expect(outageAnswer(failure(false))).toBeUndefined();
    expect(outageAnswer(new Error("no"))).toBeUndefined();
  });

  test("answers the account picture 503, not 401", async () => {
    const s = setup();
    const { cookie } = await signIn(s);
    const loader = accountPictureLoader({
      ...s.clavix,
      sendOf: () => () => Promise.reject(failure(true)),
    });
    const response = await loader({
      request: get("/media/accounts/u1/picture?v=1", { headers: { cookie } }),
      params: { accountId: "u1" },
    });
    expect(response.status).toBe(503);
  });
});

describe("the environment", () => {
  test("a missing variable stops the boot and is named", () => {
    expect(() => createClavix({ secure: true, env: {} })).toThrow(
      "API_PUBLIC_URL, APP_ORIGIN, CLAVIX_SCOPE",
    );
  });

  test("a missing CLAVIX_ variable is named by ready(), not left to a first request", async () => {
    const clavix = createClavix({
      secure: true,
      env: { APP_ORIGIN: APP, API_PUBLIC_URL: API, CLAVIX_SCOPE: "notes" },
    });
    await expect(clavix.ready()).rejects.toThrow("CLAVIX_ISSUER");
  });
});
