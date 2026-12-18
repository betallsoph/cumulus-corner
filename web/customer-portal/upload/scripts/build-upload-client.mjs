// Production-only upload bundle (after SvelteKit adapter writes dist/). Dev/preview use SvelteKit CSR.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

await build({
  configFile: false,
  root,
  envPrefix: ["PUBLIC_"],
  resolve: {
    alias: { "#lib": path.join(root, "src/lib") },
  },
  build: {
    outDir: "dist",
    emptyOutDir: false,
    lib: {
      entry: path.join(root, "src/lib/upload-boot.ts"),
      formats: ["es"],
      fileName: () => "upload.js",
    },
    rollupOptions: {
      output: { codeSplitting: false },
    },
  },
});
console.log("built dist/upload.js for static production shell");