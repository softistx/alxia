// Copies Font Awesome Free's sprite sheets next to the app, where material's
// `Icon` reads them: /assets/icons/sprites/<style>.svg, on the app's own
// origin (the CSP allows no other). The copies are generated, never committed.
// Font Awesome Pro is licensed to its owner: to use it, put its sheets in the
// same folder instead and drop `edition="free"` in app/root.tsx.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const sheets = ["solid", "regular", "brands"] as const;
const from = dirname(
  require.resolve("@fortawesome/fontawesome-free/package.json"),
);
const to = join(import.meta.dir, "..", "public", "assets", "icons", "sprites");

mkdirSync(to, { recursive: true });
for (const sheet of sheets) {
  copyFileSync(join(from, "sprites", `${sheet}.svg`), join(to, `${sheet}.svg`));
}
