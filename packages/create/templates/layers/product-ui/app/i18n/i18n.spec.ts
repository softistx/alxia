import { describe, expect, test } from "bun:test";
import { languageOf } from "./index";
import { resources } from "./resources";

function keysOf(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keysOf(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe("i18n", () => {
  test("English and French hold the same keys", () => {
    expect(keysOf(resources.fr)).toEqual(keysOf(resources.en));
  });

  test("the language follows Accept-Language, English by default", () => {
    const of = (value?: string) =>
      languageOf(
        new Request(
          "http://x",
          value ? { headers: { "accept-language": value } } : {},
        ),
      );
    expect(of()).toBe("en");
    expect(of("fr-CA,fr;q=0.9,en;q=0.8")).toBe("fr");
    expect(of("de")).toBe("en");
  });
});
