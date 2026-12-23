import { defineConfig } from "@playwright/test";

/**
 * Where Vite serves the engine's test harness (packages/engine/vite.config.ts). A server that is running already is
 * used as it is, so a second checkout needs a port of its own, or it would test the code of the first:
 * VIDEOSCRIPT_HARNESS_PORT.
 */
const HARNESS = `http://127.0.0.1:${process.env.VIDEOSCRIPT_HARNESS_PORT || 5183}`;

/**
 * Browser tests: everything that needs a real GPU. They run in the installed
 * Microsoft Edge, headless, which has the real GPU on the supported machine
 * (Gate B in docs/perf.md). Unit tests stay in Vitest.
 */
export default defineConfig({
  testDir: "tests/browser",
  testMatch: "**/*.spec.ts",
  // Kept out of the working tree: Playwright writes a last-run record here on every run.
  outputDir: "node_modules/.cache/videoscript-browser-tests",
  // One browser at a time: there is one GPU, and later tests measure real time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // For what hangs. Some draw and read back hundreds of frames, which takes three times as long beside other work.
  timeout: 90_000,
  reporter: "list",
  use: {
    baseURL: HARNESS,
    channel: "msedge",
    headless: true,
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  },
  webServer: {
    command: "node node_modules/vite/bin/vite.js --config packages/engine/vite.config.ts",
    url: HARNESS,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
