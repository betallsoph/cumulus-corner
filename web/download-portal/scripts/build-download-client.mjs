// Production download bundle (after SvelteKit adapter writes dist/). Dev/preview use SvelteKit CSR.
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicEnvShim = path.join(root, ".svelte-kit", "download-public-env.js");
const publicDownloadApi = String(process.env.PUBLIC_DOWNLOAD_API ?? "");

await writeFile(
  publicEnvShim,
  `export const PUBLIC_DOWNLOAD_API = ${JSON.stringify(publicDownloadApi)};\n`,
  "utf8",
);

await build({
  configFile: false,
  root,
  envPrefix: ["PUBLIC_"],
  resolve: {
    alias: {
      "#lib": path.join(root, "src/lib"),
      "$app/env/public": publicEnvShim,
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