/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { manifestLanguageOf, manifestResponse } from "./manifest.server";

const at = (query: string, language?: string) =>
  new Request(`https://app.test/manifest.webmanifest${query}`, {
    headers: language ? { "accept-language": language } : {},
  });

describe("the web app manifest", () => {
  test("is served in the language the page names", async () => {
    const manifest = await manifestResponse(at("?lang=fr")).json();
    expect(manifest.lang).toBe("fr");
    expect(manifest.name).toBe("Mon produit");
  });

  test("falls back to Accept-Language, then English, never a cookie", () => {
    expect(manifestLanguageOf(at("", "fr-CA,fr;q=0.9"))).toBe("fr");
    expect(manifestLanguageOf(at("", "de"))).toBe("en");
    expect(manifestLanguageOf(at("?lang=xx"))).toBe("en");
  });

  test("names the lavande colours and the placeholder icons", async () => {
    const manifest = await manifestResponse(at("?lang=en")).json();
    expect(manifest.theme_color).toBe("#485096");
    expect(manifest.background_color).toBe("#ffffff");
    const sources = manifest.icons.map((icon: { src: string }) => icon.src);
    expect(sources).toContain("/pwa-192x192.png");
    expect(sources).toContain("/pwa-512x512.png");
    expect(sources).toContain("/maskable-icon-512x512.png");
  });

  test("is served as a manifest", () => {
    expect(manifestResponse(at("")).headers.get("content-type")).toContain(
      "manifest",
    );
  });
});
