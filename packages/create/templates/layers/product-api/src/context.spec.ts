import { describe, expect, test } from "bun:test";
import { alxia } from "@softistx/alxia";
import { AUDIENCE, issuer, ORIGIN } from "./auth/test-env";
import { dpopClient } from "./auth/test-issuer";
import { userOf, viewerOf } from "./context";
import { db } from "./store";

const appOf = (mocked: boolean) =>
  alxia()
    .use(viewerOf(mocked))
    .get("/me", ({ viewer, reply }) => reply(200, { viewer }));

describe("the viewer", () => {
  test("the mock viewer is used only when AUTH_MOCK=1: off, the header is ignored", async () => {
    const response = await appOf(false).request("/me", {
      headers: { "x-mock-user": "mallory" },
    });
    expect(await response.json()).toEqual({ viewer: null });
    expect(db.users.has("mallory")).toBe(false);
  });

  test("with the mock on, the header names the viewer, created on first sight", async () => {
    const app = appOf(true);
    expect(db.users.has("grace")).toBe(false);
    const first = await app.request("/me", {
      headers: { "x-mock-user": "grace" },
    });
    expect(await first.json()).toEqual({
      viewer: { id: "grace", name: "Mock grace" },
    });
    expect(db.users.get("grace")).toEqual({ id: "grace", name: "Mock grace" });
    expect(userOf("grace", "Other").name).toBe("Mock grace");
    const anonymous = await app.request("/me");
    expect(await anonymous.json()).toEqual({ viewer: null });
  });

  test("a machine principal is refused with a 401, and no user is created", async () => {
    const client = await dpopClient();
    // client_id is "web": a token whose subject is its client is a machine's.
    const token = await issuer.token({
      jkt: client.jkt,
      audience: AUDIENCE,
      subject: "web",
    });
    const proof = await client.proof({
      method: "GET",
      url: `${ORIGIN}/me`,
      token,
    });
    const response = await appOf(false).request("/me", {
      headers: { authorization: `DPoP ${token}`, dpop: proof },
    });
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ reason: "inactive" });
    expect(db.users.has("web")).toBe(false);
  });
});
