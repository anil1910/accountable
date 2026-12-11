import { defineConfig } from "@playwright/test";
import { API_PORT, TEST_DB, WEB_PORT } from "./e2e/testDb";

// The tests start their own API and frontend on ports 8001 and 5174, on their
// own database, reset to the sample data at the start of the run and before
// each test that changes data. They never touch your data or a running dev
// server.

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    channel: "chrome",
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command:
        "uv run --directory backend python -m app.seed && " +
        `uv run uvicorn app.main:create_app --factory --app-dir backend --port ${API_PORT}`,
      url: `http://localhost:${API_PORT}/api/health`,
      env: { ACCOUNTABLE_DB: TEST_DB },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // --bypass-lock: Vite allows one dev server per project unless told
      // otherwise, and this one must run beside your own `npm run dev`.
      command: "npm run dev --workspace frontend -- --bypass-lock",
      url: `http://localhost:${WEB_PORT}`,
      env: { PORT: String(WEB_PORT), API_URL: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
