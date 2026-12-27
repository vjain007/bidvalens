import { defineConfig } from "@playwright/test";

// Uses the Chrome already installed, so no separate browser download is needed.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 45_000,
  use: { baseURL: "http://localhost:4173", channel: "chrome", viewport: { width: 1366, height: 768 } },
  webServer: { command: "node scripts/serve.mjs", port: 4173, reuseExistingServer: true },
});
