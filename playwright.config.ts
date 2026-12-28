import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  fullyParallel: true,
  workers: 4,
  timeout: 40_000,
  expect: { timeout: 4_000 },
  use: { baseURL: "http://localhost:5317", channel: "chrome", viewport: { width: 1440, height: 900 } },
  webServer: {
    command: "npx vite --port 5317 --strictPort --bypass-lock",
    url: "http://localhost:5317",
    reuseExistingServer: false,
    env: { E2E: "1" },
  },
});
