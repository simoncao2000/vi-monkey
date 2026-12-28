import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  fullyParallel: true,
  workers: 4,
  timeout: 40_000,
  expect: { timeout: 4_000 },
  use: { baseURL: "http://localhost:5317", channel: "chrome", viewport: { width: 1440, height: 900 } },
  // The second one runs real LazyVim and tmux, for tests/live.spec.ts.
  webServer: [
    ["5317", "1"],
    ["5318", "live"],
  ].map(([port, mode]) => ({
    command: `npx vite --port ${port} --strictPort --bypass-lock`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    env: { E2E: mode },
  })),
});
