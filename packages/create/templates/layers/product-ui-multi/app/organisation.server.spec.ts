import { describe, expect, test } from "bun:test";
import { type OrganisationRow, organisationHomePath } from "./organisation";
import { entryPathOf, nameOf, organisationOf } from "./organisation.server";

const row = (id: string): OrganisationRow => ({
  id,
  name: `Org ${id}`,
  role: "owner",
});

describe("organisation paths", () => {
  test("the tenant is its id in the path", () => {
    expect(organisationHomePath("abc-123")).toBe("/organisations/abc-123/home");
    expect(organisationHomePath("a/b")).toBe("/organisations/a%2Fb/home");
  });

  test("the entry opens the only organisation, else the picker", () => {
    expect(entryPathOf([row("one")])).toBe("/organisations/one/home");
    expect(entryPathOf([])).toBe("/organisations");
    expect(entryPathOf([row("one"), row("two")])).toBe("/organisations");
  });
});

describe("organisationOf", () => {
  test("no id in the URL is no organisation", () => {
    expect(organisationOf([row("one")], undefined)).toBeUndefined();
  });

  test("one of the viewer's own is found", () => {
    expect(organisationOf([row("one"), row("two")], "two")?.id).toBe("two");
  });

  test("one the viewer is not in is a 404, like one that does not exist", () => {
    let status: number | undefined;
    try {
      organisationOf([row("one")], "someone-elses");
    } catch (error) {
      status = (error as { init?: { status?: number } }).init?.status;
    }
    expect(status).toBe(404);
  });
});

describe("nameOf", () => {
  const post = (body: unknown) =>
    new Request("http://localhost/organisations/new", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  test("trims the name", async () => {
    expect(await nameOf(post({ name: "  Acme " }))).toBe("Acme");
  });

  test("empty when it is missing or not text", async () => {
    expect(await nameOf(post({}))).toBe("");
    expect(await nameOf(post({ name: 3 }))).toBe("");
  });
});
