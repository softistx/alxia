import { reactRouter } from "@react-router/dev/vite";
import { alxia } from "@softistx/alxia-react-router/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), alxia()],
  resolve: {
    tsconfigPaths: true,
  },
  build: {
    // Fonts stay files: the CSP's `font-src 'self'` refuses a `data:` font, and
    // Vite would inline KaTeX_Size3-Regular.woff2 (3.6 KB, under its 4 KB limit).
    assetsInlineLimit: (file) =>
      /\.(woff2?|ttf)$/.test(file) ? false : undefined,
  },
});
