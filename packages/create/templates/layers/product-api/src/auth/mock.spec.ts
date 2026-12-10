import { expect, test } from "bun:test";
import { authMockOf } from "./mock";

test("the mock identity is off unless AUTH_MOCK is 1", () => {
  expect(authMockOf({})).toBe(false);
  expect(authMockOf({ AUTH_MOCK: "0" })).toBe(false);
  expect(
    authMockOf({ AUTH_MOCK: "1", NODE_ENV: "development" }, () => {}),
  ).toBe(true);
});

test("the mock identity is refused in production", () => {
  expect(() => authMockOf({ AUTH_MOCK: "1", NODE_ENV: "production" })).toThrow(
    "refused with NODE_ENV=production",
  );
  expect(authMockOf({ NODE_ENV: "production" })).toBe(false);
});

test("a mock that is on warns loudly, once", () => {
  const warnings: string[] = [];
  authMockOf({ AUTH_MOCK: "1" }, (message) => warnings.push(message));
  expect(warnings).toHaveLength(1);
  expect(warnings[0]).toContain("AUTH_MOCK=1");
  authMockOf({}, (message) => warnings.push(message));
  expect(warnings).toHaveLength(1);
});
