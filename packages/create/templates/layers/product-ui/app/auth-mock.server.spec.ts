import { describe, expect, test } from "bun:test";
import { authMockOf } from "./auth-mock.server";

describe("authMockOf", () => {
  test("is off unless AUTH_MOCK=1", () => {
    expect(authMockOf({})).toBe(false);
    expect(authMockOf({ AUTH_MOCK: "0" })).toBe(false);
  });

  test("is on with AUTH_MOCK=1", () => {
    expect(
      authMockOf({ AUTH_MOCK: "1", NODE_ENV: "development" }, () => {}),
    ).toBe(true);
  });

  test("is refused with NODE_ENV unset, production or staging", () => {
    for (const NODE_ENV of [undefined, "production", "staging"]) {
      expect(() => authMockOf({ AUTH_MOCK: "1", NODE_ENV })).toThrow(
        "refused unless NODE_ENV is development or test",
      );
    }
    expect(authMockOf({ NODE_ENV: "production" })).toBe(false);
  });

  test("is accepted with NODE_ENV=test", () => {
    expect(authMockOf({ AUTH_MOCK: "1", NODE_ENV: "test" }, () => {})).toBe(
      true,
    );
  });
});

describe("authMockOf warning", () => {
  test("warns loudly when the mock is on, and not when it is off", () => {
    const warnings: string[] = [];
    authMockOf({ AUTH_MOCK: "1", NODE_ENV: "development" }, (message) =>
      warnings.push(message),
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("AUTH_MOCK=1");
    authMockOf({}, (message) => warnings.push(message));
    expect(warnings).toHaveLength(1);
  });
});
