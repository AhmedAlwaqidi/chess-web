import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  // Release QA runs the same suite on all engines plus a touch viewport; the
  // local loop stays on Chromium only to keep the feedback fast.
  projects: process.env.CI
    ? [
        { name: "chromium", use: { browserName: "chromium" } },
        { name: "firefox", use: { browserName: "firefox" } },
        { name: "webkit", use: { browserName: "webkit" } },
        {
          name: "mobile",
          use: {
            browserName: "chromium",
            viewport: { width: 390, height: 844 },
            hasTouch: true,
            isMobile: true,
          },
        },
      ]
    : [{ name: "chromium", use: { browserName: "chromium" } }],
  use: {
    baseURL: "http://localhost:5173",
  },
  webServer: {
    command: "npx vite --port 5173 --strictPort",
    url: "http://localhost:5173",
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
