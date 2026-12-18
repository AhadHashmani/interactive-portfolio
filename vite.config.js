import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  // Keep hashed bundles beside index.html. Sync clients can rename a recreated assets/ folder.
  build: { assetsDir: "" },
});
