import { describe, expect, test } from "bun:test";
import { alxia } from "@softistx/alxia";
import type { ClavixTenantUser } from "@softistx/alxia-clavix/machine";
import { clavixPictureRoute } from "@softistx/alxia-clavix/picture";
import { clavixSettings } from "./clavix";
import { clavixPictureOf } from "./picture";
import { issuer } from "./test-env";

const PICTURE = `${issuer.issuer}/avatars/a.png`;
const PATH = "/media/accounts/u1/picture?v=3";

// The machine client and the image host are stand-ins: the handler's own
// checks (origin, type, size, 404 on a refusal) are the package's specs'.
const machine = {
  user: async () => ({ id: "u1", picture: PICTURE }) as ClavixTenantUser,
};
const image = (async () =>
  new Response(new Uint8Array([1, 2, 3]), {
    headers: { "content-type": "image/png" },
  })) as unknown as typeof fetch;

const appOf = (
  authorize?: Parameters<typeof clavixPictureOf>[0]["authorize"],
) => {
  const picture = clavixPictureOf({
    settings: clavixSettings,
    machine,
    fetch: image,
    ...(authorize === undefined ? {} : { authorize }),
  });
  if (picture === undefined) throw new Error("no picture handler");
  // The viewer a real app's guard resolves: here, an `x-viewer` header.
  return alxia()
    .derive(({ request }) => ({ viewer: request.headers.get("x-viewer") }))
    .plugin(clavixPictureRoute(picture));
};

describe("the account picture route", () => {
  test("a signed-in viewer is authorised: the image is streamed", async () => {
    const response = await appOf().request(PATH, {
      headers: { "x-viewer": "ada" },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([
      1, 2, 3,
    ]);
  });

  test("an authorize that refuses narrows the route: a 404 even when signed in", async () => {
    const response = await appOf(
      (_request, accountId, { viewer }) => viewer === accountId,
    ).request(PATH, { headers: { "x-viewer": "ada" } });
    expect(response.status).toBe(404);
    const own = await appOf(
      (_request, accountId, { viewer }) => viewer === accountId,
    ).request(PATH, { headers: { "x-viewer": "u1" } });
    expect(own.status).toBe(200);
  });

  test("an anonymous request is a 404, like a missing picture", async () => {
    expect((await appOf().request(PATH)).status).toBe(404);
  });

  test("without the machine client's variables there is no handler, so no route", () => {
    expect(clavixPictureOf({ settings: clavixSettings })).toBeUndefined();
  });
});
