import { defineWorkerContract } from "@softistx/alxia-react-router/pwa";

/**
 * Shared by the worker (`app/service-worker.ts`), the page and the server: the
 * worker's caches are named `my-product-<kind>-<version>`.
 */
export const workerContract = defineWorkerContract({
  cachePrefix: "my-product",
});

// `lavande`'s primary, as the hex a manifest and a `theme-color` meta need
// (`themeColorHex("oklch(46% 0.1135 276.35)")`). The browser's address bar and
// the installed app's frame wear it; change it only with the product's logo.
export const THEME_COLOR = "#485096";
export const BACKGROUND_COLOR = "#ffffff";

/** The languages the manifest is translated in: the app's own (`app/i18n`). */
export const MANIFEST_LANGUAGES = ["en", "fr"] as const;
