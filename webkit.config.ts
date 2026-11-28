import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4322";
export default defineConfig({
  testDir: "./tests",
  timeout: 120_000,
  // The 3D scenes compile shaders on first use. Run one background browser
  // so competing WebGL contexts do not delay the first usable frame.
  workers: 1,
  expect: { timeout: 20_000 },
  use: { browserName: "webkit", headless: true, baseURL, viewport: { width: 1280, height: 800 } },
  webServer: {
    command: "next start -H 127.0.0.1 -p 4322",
    url: baseURL,
    reuseExistingServer: false
  }
});
