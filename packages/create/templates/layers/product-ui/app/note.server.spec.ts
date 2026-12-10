import { describe, expect, test } from "bun:test";
import { noteOf } from "./note.server";

const post = (headers: Record<string, string>, body: unknown) =>
  new Request("http://localhost:3000/", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

const statusOf = async (run: Promise<unknown>) => {
  try {
    await run;
  } catch (error) {
    return (error as { init?: { status?: number } }).init?.status;
  }
  return undefined;
};

describe("noteOf", () => {
  test("reads the trimmed text of a same-site JSON post", async () => {
    const request = post({ origin: "http://localhost:3000" }, { text: " hi " });
    expect(await noteOf(request)).toBe("hi");
  });

  test("refuses a cross-site post with a 403", async () => {
    const request = post({ origin: "https://evil.example" }, { text: "x" });
    expect(await statusOf(noteOf(request))).toBe(403);
    const fetched = post({ "sec-fetch-site": "cross-site" }, { text: "x" });
    expect(await statusOf(noteOf(fetched))).toBe(403);
  });

  test("refuses a native form post with a 415", async () => {
    const request = new Request("http://localhost:3000/", {
      method: "POST",
      headers: { origin: "http://localhost:3000" },
      body: new URLSearchParams({ text: "x" }),
    });
    expect(await statusOf(noteOf(request))).toBe(415);
  });
});
