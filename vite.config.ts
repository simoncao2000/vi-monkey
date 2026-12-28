import { defineConfig } from "vite";
import { live } from "./scripts/terminal/live.ts";

export default defineConfig({
  // Most browser tests are about the recorded screens.
  plugins: process.env.E2E === "1" ? [] : [live()],
  // A file saved while the browser tests run would reload the page under them.
  // Live LazyVim and tmux use the socket that belongs to hmr, so their tests keep it.
  server: process.env.E2E ? { watch: null, ...(process.env.E2E !== "live" && { hmr: false }) } : {},
});
