import { describe, expect, test } from "bun:test";
import { alxia } from "@softistx/alxia";
import {
  clavixResourceOf,
  clavixSettings,
  replayStoreOf,
  requireScope,
} from "./clavix";
import { AUDIENCE, issuer, ORIGIN } from "./test-env";
import { dpopClient } from "./test-issuer";

// A token the local issuer signed, a DPoP proof of the client it is bound to,
// and the guard in front of one route: no Clavix tenant, no network.
const client = await dpopClient();

const appOf = async () => {
  const resource = clavixResourceOf({
    replay: await replayStoreOf(undefined),
    viewerOf: (principal) => ({ id: principal.subject }),
  });
  return alxia()
    .use(resource.viewer)
    .get("/me", ({ viewer, reply }) => reply(200, { viewer }));
};

async function call(
  app: Awaited<ReturnType<typeof appOf>>,
  options: { scope?: string; token?: string; proof?: string } = {},
) {
  const token =
    options.token ??
    (await issuer.token({
      jkt: client.jkt,
      audience: AUDIENCE,
      ...(options.scope === undefined ? {} : { scope: options.scope }),
    }));
  const proof =
    options.proof ??
    (await client.proof({ method: "GET", url: `${ORIGIN}/me`, token }));
  const response = await app.request("/me", {
    headers: { authorization: `DPoP ${token}`, dpop: proof },
  });
  return { response, token, proof };
}

describe("the Clavix resource guard", () => {
  test("reads the settings the environment holds", () => {
    expect(clavixSettings.issuer).toBe(issuer.issuer);
    expect(clavixSettings.scope).toBe("notes");
  });

  test("a request with no Authorization header is anonymous", async () => {
    const response = await (await appOf()).request("/me");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ viewer: null });
  });

  test("a signed access token with its DPoP proof is accepted, and gives the viewer", async () => {
    const { response } = await call(await appOf());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ viewer: { id: "ada" } });
  });

  test("a DPoP proof used twice is refused the second time", async () => {
    const app = await appOf();
    const first = await call(app);
    expect(first.response.status).toBe(200);
    const again = await call(app, { token: first.token, proof: first.proof });
    expect(again.response.status).toBe(401);
    expect(await again.response.json()).toMatchObject({
      reason: "dpop_proof_replay",
    });
  });

  test("a token without the required scope is a 403", async () => {
    const { response } = await call(await appOf(), { scope: "other" });
    expect(response.status).toBe(403);
    expect(response.headers.get("www-authenticate")).toContain(
      "insufficient_scope",
    );
  });

  test("a token with no proof is refused", async () => {
    const token = await issuer.token({ jkt: client.jkt, audience: AUDIENCE });
    const response = await (await appOf()).request("/me", {
      headers: { authorization: `DPoP ${token}` },
    });
    expect(response.status).toBe(401);
  });
});

describe("replayStoreOf", () => {
  test("without REDIS_URL, a proof is claimed once in the process", async () => {
    const store = await replayStoreOf(undefined);
    expect(await store.claim("jti-1", 1000)).toBe(true);
    expect(await store.claim("jti-1", 1000)).toBe(false);
  });
});

describe("start-up checks", () => {
  test("an unset or empty CLAVIX_SCOPE is refused, naming the variable", () => {
    expect(() => requireScope({ ...clavixSettings, scope: undefined })).toThrow(
      "CLAVIX_SCOPE is required",
    );
    expect(() => requireScope({ ...clavixSettings, scope: "" })).toThrow(
      "CLAVIX_SCOPE is required",
    );
    expect(requireScope(clavixSettings)).toBe(clavixSettings);
  });

  test("in production without REDIS_URL, warns that the store is per process", async () => {
    const warnings: string[] = [];
    await replayStoreOf(undefined, {
      nodeEnv: "production",
      warn: (message) => warnings.push(message),
    });
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("per process");
    expect(warnings[0]).toContain("REDIS_URL");
    await replayStoreOf(undefined, {
      nodeEnv: "development",
      warn: (message) => warnings.push(message),
    });
    expect(warnings).toHaveLength(1);
  });

  test("with REDIS_URL, claims through Redis: SET NX PX, true once", async () => {
    const sent: unknown[][] = [];
    const seen = new Set<string>();
    const client = {
      send: async (command: string, args: string[]) => {
        sent.push([command, ...args]);
        const [key = ""] = args;
        if (seen.has(key)) return null;
        seen.add(key);
        return "OK";
      },
    };
    let url = "";
    const store = await replayStoreOf("redis://example:6379", {
      connect: async (given) => {
        url = given;
        return { client } as never;
      },
    });
    expect(url).toBe("redis://example:6379");
    expect(await store.claim("jkt:1", 60_000)).toBe(true);
    expect(await store.claim("jkt:1", 60_000)).toBe(false);
    expect(sent[0]).toEqual([
      "SET",
      "app:dpop:jkt:1",
      "1",
      "NX",
      "PX",
      "60000",
    ]);
  });
});
