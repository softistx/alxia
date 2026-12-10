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

  test("the legal pages say they are placeholders, in both languages", () => {
    expect(resources.en.app.legal.terms.body).toContain("PLACEHOLDER");
    expect(resources.en.app.legal.privacy.body).toContain("PLACEHOLDER");
    expect(resources.fr.app.legal.terms.body).toContain("PROVISOIRE");
    expect(resources.fr.app.legal.privacy.body).toContain("PROVISOIRE");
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

  test("the lang cookie wins over Accept-Language", () => {
    const of = (cookie: string, asked?: string) =>
      languageOf(
        new Request("http://x", {
          headers: {
            cookie,
            ...(asked ? { "accept-language": asked } : {}),
          },
        }),
      );
    expect(of("a=1; lang=fr", "en")).toBe("fr");
    expect(of("lang=en", "fr")).toBe("en");
    expect(of("lang=de", "fr")).toBe("fr");
  });
});
