// Static build for GitHub Pages: `bun run build:pages` -> dist-pages/.
// BASE_PATH is the repo name, e.g. "/oneword/" (set by the deploy workflow).
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: fileURLToPath(new URL("./pages", import.meta.url)),
  base: process.env.BASE_PATH ?? "/",
  envDir: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
 build: {
  outDir: fileURLToPath(new URL("./dist-pages", import.meta.url)),
  emptyOutDir: true,
  rollupOptions: { input: fileURLToPath(new URL("./pages/index.html", import.meta.url)) },
},

});
