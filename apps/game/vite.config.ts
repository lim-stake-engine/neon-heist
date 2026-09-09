import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
export default defineConfig(({ mode }) => ({
  plugins: [svelte()],
  define: { __FIXTURE_BUILD__: JSON.stringify(mode === "fixture") },
  build: { sourcemap: false, target: "es2022" }
}));
