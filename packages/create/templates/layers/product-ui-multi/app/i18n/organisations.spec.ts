import { describe, expect, test } from "bun:test";
import { resources } from "./organisations";

function keysOf(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keysOf(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe("organisation words", () => {
  test("English and French hold the same keys", () => {
    expect(keysOf(resources.fr)).toEqual(keysOf(resources.en));
  });
});
