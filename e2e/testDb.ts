import os from "node:os";
import path from "node:path";

// The end-to-end tests use their own database, outside OneDrive, so they
// never touch your data. playwright.config.ts and helpers.ts both use it.
export const TEST_DB = path.join(os.tmpdir(), "accountable-e2e.db");
export const API_PORT = 8001;
export const WEB_PORT = 5174;
