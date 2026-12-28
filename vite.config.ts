import { defineConfig } from "vite";

export default defineConfig({
  // The libraries and the font ask for their licence text to travel with them.
  build: { license: { fileName: "licenses.txt" } },
  // A file saved while the browser tests run would reload the page under them.
  server: process.env.E2E ? { watch: null, hmr: false } : {},
});
