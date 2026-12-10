/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { Identity } from "./identity.server";
import { settingsPage } from "./settings.server";

const ada: Identity = {
  id: "ada",
  name: "Ada",
  email: "ada@example.test",
  picture: null,
};
const request = new Request("https://app.test/settings");

describe("the settings page", () => {
  test("sends a guest through the sign-in, then back to the settings", async () => {
    const thrown = await settingsPage(request, async () => null, {}).catch(
      (error: unknown) => error,
    );
    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).headers.get("location")).toBe(
      "/sign-in?next=%2Fsettings",
    );
  });

  test("gives the identity, the issuer and the API address from the environment", async () => {
    const page = await settingsPage(request, async () => ada, {
      CLAVIX_ISSUER: "https://id.example.test",
      API_PUBLIC_URL: "https://api.example.test/",
    });
    expect(page).toEqual({
      identity: ada,
      issuer: "https://id.example.test",
      apiUrl: "https://api.example.test/graphql",
    });
  });

  test("leaves out what the environment does not say", async () => {
    const page = await settingsPage(request, async () => ada, {});
    expect(page.issuer).toBeNull();
    expect(page.apiUrl).toBeNull();
  });
});
