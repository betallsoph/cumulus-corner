import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const portalRoot = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** @param {string} publicDownloadApi @param {string} outDir @returns {Promise<string>} */
export async function buildApiClientBundle(publicDownloadApi, outDir) {
  const env = {
    ...process.env,
    PUBLIC_DOWNLOAD_API: publicDownloadApi ?? "",
  };

  // Regenerate `.svelte-kit/generated/build/env/public/client.js` the same way production does.
  execFileSync("npx", ["vite", "build"], {
    cwd: portalRoot,
    env,
    stdio: "pipe",
  });

  execFileSync(
    "npx",
    ["vite", "build", "--config", join(portalRoot, "tests/support/vite.api-client-probe.config.mjs")],
    {
      cwd: portalRoot,
      env: { ...env, OUT_DIR: outDir },
      stdio: "pipe",
    },
  );

  return join(outDir, "api-client.js");
}