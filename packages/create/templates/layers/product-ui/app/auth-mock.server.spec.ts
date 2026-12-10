import { describe, expect, test } from "bun:test";
import { authMockOf } from "./auth-mock.server";

describe("authMockOf", () => {
  test("is off unless AUTH_MOCK=1", () => {
    expect(authMockOf({})).toBe(false);
    expect(authMockOf({ AUTH_MOCK: "0" })).toBe(false);
  });

  test("is on with AUTH_MOCK=1", () => {
    expect(authMockOf({ AUTH_MOCK: "1" }, () => {})).toBe(true);
  });

  test("is refused with NODE_ENV=production", () => {
    expect(() =>
      authMockOf({ AUTH_MOCK: "1", NODE_ENV: "production" }),
    ).toThrow("refused with NODE_ENV=production");
  });
});

describe("authMockOf warning", () => {
  test("warns loudly when the mock is on, and not when it is off", () => {
    const warnings: string[] = [];
    authMockOf({ AUTH_MOCK: "1" }, (message) => warnings.push(message));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("AUTH_MOCK=1");
    authMockOf({}, (message) => warnings.push(message));
    expect(warnings).toHaveLength(1);
  });
});
