import { defineConfig } from "@playwright/test";
const live = process.env.RUN_LIVE === "1";
const baseURL = live ? "http://localhost:5173" : "http://127.0.0.1:15373";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  timeout: 30000,
  use: {
    baseURL,
    browserName: "chromium",
    channel: process.env.CI ? undefined : "msedge",
    trace: "retain-on-failure",
  },
  webServer: {
    command: live
      ? "npm run dev"
      : "npm exec -- vite --host 127.0.0.1 --port 15373 --strictPort",
    url: baseURL,
    reuseExistingServer: live && !process.env.CI,
  },
  reporter: "list",
});
