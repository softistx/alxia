import { reactRouter } from "@react-router/dev/vite";
import { alxia } from "@softistx/alxia-react-router/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), alxia()],
  resolve: {
    tsconfigPaths: true,
  },
});
