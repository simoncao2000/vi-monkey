import { defineConfig } from "@playwright/test";

/** GitHub's machines are a few times slower, and each LazyVim test runs two Neovims. */
const ci = Boolean(process.env.CI);

export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  fullyParallel: true,
  workers: ci ? 2 : 4,
  timeout: ci ? 150_000 : 40_000,
  expect: { timeout: ci ? 15_000 : 4_000 },
  use: { baseURL: "http://localhost:5317", channel: "chrome", viewport: { width: 1440, height: 900 } },
  webServer: {
    command: "npx vite --port 5317 --strictPort --bypass-lock",
    url: "http://localhost:5317",
    reuseExistingServer: false,
    env: { E2E: "1" },
  },
});
