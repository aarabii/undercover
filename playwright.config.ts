import { defineConfig, devices } from "@playwright/test";

const webPort = Number(process.env.E2E_WEB_PORT ?? 4321);
const apiPort = Number(process.env.E2E_API_PORT ?? 8787);
const webOrigin = `http://localhost:${webPort}`;

// Custom ports mean several checkouts may be testing at once, so never borrow
// a server that is already running: it could be serving someone else's code.
const usesCustomPorts = Boolean(process.env.E2E_WEB_PORT || process.env.E2E_API_PORT);
const reuseExistingServer = !usesCustomPorts && !process.env.CI;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 180000,
  expect: {
    timeout: 15000,
  },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  use: {
    baseURL: webOrigin,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // PW_CHANNEL=chrome uses an installed Chrome instead of Playwright's own browser.
        channel: process.env.PW_CHANNEL || undefined,
      },
    },
  ],
  webServer: [
    {
      // --var, because values in .dev.vars override plain environment variables.
      command: `bun run --cwd apps/server dev --port ${apiPort} --inspector-port 0 --var ALLOWED_ORIGINS:${webOrigin}`,
      port: apiPort,
      reuseExistingServer,
      timeout: 60000,
    },
    {
      command: `bun run --cwd apps/web dev --port ${webPort}`,
      port: webPort,
      reuseExistingServer,
      timeout: 60000,
      env: {
        PUBLIC_WS_HOST: `localhost:${apiPort}`,
        PUBLIC_SITE_URL: webOrigin,
        // Any key will do: tests/e2e/fixtures.ts keeps Cloudflare's script out of the tests.
        PUBLIC_TURNSTILE_SITEKEY: "e2e-site-key",
      },
    },
  ],
});
