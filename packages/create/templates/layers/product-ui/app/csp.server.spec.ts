/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { alxia } from "@softistx/alxia";
import { directivesOf, pageHeadersOf } from "./csp.server";
import { feedbackOf } from "./feedback.server";

const widget = feedbackOf({
  FEEDBACK_WIDGET_SRC: "https://widget.example.com/loader.js",
  FEEDBACK_WIDGET_KEY: "k",
});

async function policyOf(
  production: boolean,
  on: boolean,
  issuer: string | null = null,
) {
  const app = alxia()
    .use(pageHeadersOf(production, on ? widget : null, issuer))
    .get("/page", ({ reply }) => reply(200, "ok"));
  const response = await app.request("/page");
  const policy = response.headers.get("content-security-policy") ?? "";
  return new Map(
    policy.split("; ").map((directive) => {
      const [name = "", ...sources] = directive.split(" ");
      return [name, sources] as const;
    }),
  );
}

describe("the page policy", () => {
  test("without the widget, no foreign origin anywhere", async () => {
    const policy = await policyOf(true, false);
    for (const sources of policy.values()) {
      expect(sources.join(" ")).not.toContain("widget.example.com");
    }
    expect(policy.get("connect-src")).toEqual(["'self'"]);
  });

  test("with the widget, its origin is in script-src and connect-src only", async () => {
    const policy = await policyOf(true, true);
    expect(policy.get("script-src")).toContain("https://widget.example.com");
    expect(policy.get("connect-src")).toEqual([
      "'self'",
      "https://widget.example.com",
    ]);
    for (const [name, sources] of policy) {
      if (name === "script-src" || name === "connect-src") continue;
      expect(sources).not.toContain("https://widget.example.com");
    }
  });

  test("the worker and the manifest stay this site's own, with or without the widget", async () => {
    for (const on of [false, true]) {
      const policy = await policyOf(false, on);
      expect(policy.get("worker-src")).toEqual(["'self'"]);
      expect(policy.get("manifest-src")).toEqual(["'self'"]);
    }
  });

  test("the script policy keeps its nonce and strict-dynamic with the widget", async () => {
    const sources = (await policyOf(true, true)).get("script-src") ?? [];
    expect(sources.some((source) => source.startsWith("'nonce-"))).toBe(true);
    expect(sources).toContain("'strict-dynamic'");
  });

  test("no directive change when the widget is off", () => {
    expect(directivesOf(null)).toEqual({});
  });

  test("form-action allows the Clavix issuer's origin, for the sign-out redirect", async () => {
    const policy = await policyOf(true, false, "https://acme.clavix.example/");
    expect(policy.get("form-action")).toEqual([
      "'self'",
      "https://acme.clavix.example",
    ]);
  });

  test("form-action stays 'self' with no issuer (mock mode)", async () => {
    const policy = await policyOf(true, true);
    expect(policy.get("form-action")).toEqual(["'self'"]);
    expect(directivesOf(null)).toEqual({});
  });
});
