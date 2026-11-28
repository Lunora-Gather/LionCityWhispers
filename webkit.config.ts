import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4322";
export default defineConfig({
  testDir: "./tests",
  timeout: 120_000,
  workers: 2,
  use: { browserName: "webkit", headless: true, baseURL, viewport: { width: 1280, height: 800 } },
  webServer: {
    command: "next start -H 127.0.0.1 -p 4322",
    url: baseURL,
    reuseExistingServer: false
  }
});
