import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, preview } from "vite";

// Keep the server independent of file sync and simultaneous development builds.
const outDir = await mkdtemp(join(tmpdir(), "portfolio-drive-"));
const config = { base: "./", build: { outDir }, logLevel: "error" };
await build(config);
const server = await preview({
  ...config,
  preview: { host: "127.0.0.1", port: 8029, strictPort: true },
});
async function close() {
  await server.close();
  await rm(outDir, { recursive: true, force: true });
}
process.once("SIGTERM", close);
process.once("SIGINT", close);
