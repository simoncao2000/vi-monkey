import { defineConfig } from "vite";

export default defineConfig({
  // A file saved while the browser tests run would reload the page under them.
  server: process.env.E2E ? { watch: null, hmr: false } : {},
});
