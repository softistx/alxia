import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { languageCookie, setLanguage } from "./language.server";

function post(body: unknown, origin = "http://localhost:5173") {
  return new Request("http://localhost:5173/language", {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify(body),
  });
}

describe("language cookie", () => {
  const before = process.env["APP_ORIGIN"];
  beforeEach(() => {
    process.env["APP_ORIGIN"] = "http://localhost:5173";
  });
  afterEach(() => {
    if (before === undefined) delete process.env["APP_ORIGIN"];
    else process.env["APP_ORIGIN"] = before;
  });

  test("is Lax, site-wide, a year, and Secure only in production", () => {
    expect(languageCookie("fr", false)).toBe(
      "lang=fr; Path=/; Max-Age=31536000; SameSite=Lax",
    );
    expect(languageCookie("en", true)).toEndWith("; SameSite=Lax; Secure");
  });

  test("the action sets it for a shipped language", async () => {
    const env = { NODE_ENV: "production" };
    const reply = await setLanguage(post({ language: "fr" }), env);
    expect(reply.init?.headers).toEqual({
      "Set-Cookie": languageCookie("fr", true),
    });
  });

  test("refuses a language the app does not ship", async () => {
    await expect(setLanguage(post({ language: "de" }))).rejects.toBeDefined();
  });
});
