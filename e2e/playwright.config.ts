import { defineConfig } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(here, "..");
export const dataDir = path.join(here, ".data");
export const testDb = path.join(dataDir, "e2e.db");
export const apiPort = 8100;
export const webPort = 5180;

// The tests never touch the real database.
if (path.resolve(testDb) === path.join(root, "backend", "data", "accountable.db")) {
  throw new Error("The end-to-end tests must use their own database");
}

// Start from nothing: the backend seeds a new database when it starts (R45).
// Only the main process does this; workers load this file too.
if (!process.env.TEST_WORKER_INDEX) {
  fs.rmSync(dataDir, { recursive: true, force: true });
  fs.mkdirSync(dataDir, { recursive: true });
}

const env = {
  ACCOUNTABLE_DB: testDb,
  ACCOUNTABLE_API_PORT: String(apiPort),
  ACCOUNTABLE_WEB_PORT: String(webPort),
  ACCOUNTABLE_VITE_CACHE: "node_modules/.vite-e2e",
};

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // CI uploads the HTML report when a test fails.
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: {
    channel: "chrome",
    baseURL: `http://localhost:${webPort}`,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: `uv run uvicorn accountable.main:app --app-dir backend --host 127.0.0.1 --port ${apiPort}`,
      cwd: root,
      env,
      url: `http://127.0.0.1:${apiPort}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // --bypass-lock: Vite allows one dev server per project unless told otherwise,
      // and `npm test` must work while `npm run dev` is running.
      command: "npm run dev -w frontend -- --bypass-lock",
      cwd: root,
      env,
      url: `http://localhost:${webPort}`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
