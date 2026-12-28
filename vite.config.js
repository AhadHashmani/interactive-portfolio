import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  // Keep the optimizer out of OneDrive, which can rename its deps folder during updates.
  cacheDir: join(tmpdir(), "portfolio-drive-vite"),
  optimizeDeps: { include: ["jolt-physics/wasm"] },
  // Keep hashed bundles beside index.html. Sync clients can rename a recreated assets/ folder.
  build: {
    assetsDir: "",
    // OneDrive can rename freshly recreated folders (e.g. "grid 2").
    // Update the existing media folders in place on synced workstations.
    emptyOutDir: process.cwd().includes("OneDrive") ? false : undefined,
  },
});
