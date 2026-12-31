import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

// The upload test gets a fresh private folder, shared with its server through the environment.
process.env.UPLOAD_TEST_FOLDER ??= mkdtempSync(join(tmpdir(), "bidvalens-test-"));

// Uses the Chrome already installed, so no separate browser download is needed.
// Port 4174 is the public copy, without uploads. 4173 is left free for the demo itself.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 45_000,
  use: { baseURL: "http://localhost:4174", channel: "chrome", viewport: { width: 1366, height: 768 } },
  webServer: [
    { command: "node scripts/serve.mjs", port: 4174, env: { PORT: "4174" } },
    {
      command: `uv run -q --project ../pipeline python ../pipeline/tests/stand_in.py 4181 "${process.env.UPLOAD_TEST_FOLDER}"`,
      port: 4181,
    },
    {
      command: `uv run -q --project ../pipeline python ../pipeline/tests/stand_in_online.py 4182 "${process.env.UPLOAD_TEST_FOLDER}"`,
      port: 4182,
    },
  ],
});
