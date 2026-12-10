import { expect, test } from "bun:test";
import { authMockOf } from "./mock";

test("the mock identity is off unless AUTH_MOCK is 1", () => {
  expect(authMockOf({})).toBe(false);
  expect(authMockOf({ AUTH_MOCK: "0" })).toBe(false);
  expect(
    authMockOf({ AUTH_MOCK: "1", NODE_ENV: "development" }, () => {}),
  ).toBe(true);
});

test("the mock identity is refused unless NODE_ENV is development or test", () => {
  for (const NODE_ENV of [undefined, "production", "staging"]) {
    expect(() => authMockOf({ AUTH_MOCK: "1", NODE_ENV })).toThrow(
      "refused unless NODE_ENV is development or test",
    );
  }
  expect(authMockOf({ NODE_ENV: "production" })).toBe(false);
  expect(authMockOf({ AUTH_MOCK: "1", NODE_ENV: "test" }, () => {})).toBe(true);
});

test("a mock that is on warns loudly, once", () => {
  const warnings: string[] = [];
  authMockOf({ AUTH_MOCK: "1", NODE_ENV: "development" }, (message) =>
    warnings.push(message),
  );
  expect(warnings).toHaveLength(1);
  expect(warnings[0]).toContain("AUTH_MOCK=1");
  authMockOf({}, (message) => warnings.push(message));
  expect(warnings).toHaveLength(1);
});
