import { defineConfig } from "playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 30000,
  workers: 1,
  use: {
    actionTimeout: 8000,
    baseURL: "http://127.0.0.1:8029",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    viewport: { width: 1180, height: 760 },
  },
  webServer: {
    command: "node tests/serve-build.js",
    url: "http://127.0.0.1:8029",
    timeout: 30000,
  },
});
