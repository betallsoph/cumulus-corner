import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const portalRoot = join(dirname(fileURLToPath(import.meta.url)), "../..");
const publicEnvModule = join(portalRoot, ".svelte-kit/generated/build/env/public/client.js");

export default defineConfig({
  root: portalRoot,
  resolve: {
    alias: {
      "$app/env/public": publicEnvModule,
    },
  },
  build: {
    lib: {
      entry: join(portalRoot, "tests/support/api-client-probe.ts"),
      formats: ["es"],
      fileName: "api-client",
    },
    outDir: process.env.OUT_DIR ?? join(portalRoot, ".tmp-api-client-build"),
    emptyOutDir: true,
    target: "es2022",
    minify: true,
  },
});