// Production download bundle (after SvelteKit adapter writes dist/). Dev/preview use SvelteKit CSR.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicEnvModule = path.join(root, ".svelte-kit/generated/build/env/public/client.js");

await build({
  configFile: false,
  root,
  envPrefix: ["PUBLIC_"],
  resolve: {
    alias: {
      "#lib": path.join(root, "src/lib"),
      "$app/env/public": publicEnvModule,
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: false,
    lib: {
      entry: path.join(root, "src/lib/download-boot.ts"),
      formats: ["es"],
      fileName: () => "download.js",
    },
    rollupOptions: {
      output: { codeSplitting: false },
    },
  },
});
console.log("built dist/download.js for static production shell");