import { describe, expect, test } from "bun:test";

// The route table is the tenant's address: by id under `/organisations`, never
// a slug, and English in every segment. Read as text, since the route helpers
// need the router's build to run.
const source = await Bun.file(`${import.meta.dir}/routes.ts`).text();
const paths = [...source.matchAll(/route\(\s*"([^"]+)"/g)].map(
  (match) => match[1] ?? "",
);

describe("routes", () => {
  test("an organisation's pages sit under /organisations/:organisationId", () => {
    expect(paths).toContain("organisations");
    expect(paths).toContain("organisations/new");
    expect(paths).toContain("organisations/:organisationId/home");
  });

  test("no segment is a slug", () => {
    expect(paths.filter((path) => /:\w*slug/i.test(path))).toEqual([]);
  });

  test("settings and the entry need no organisation", () => {
    expect(paths).toContain("settings");
    expect(paths).toContain("home");
  });
});
