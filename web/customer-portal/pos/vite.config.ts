import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const prodApi =
  process.env.VITE_POS_API && String(process.env.VITE_POS_API).trim() !== "";

/** Bản có VITE_POS_API: thay mock bằng stub, không kèm mã QR thử. */
function stripMockForProdBuild(): Plugin {
  if (!prodApi) return { name: "pos-mock-dev" };
  const remap: Array<[suffix: string, stub: string]> = [
    ["mock/server.ts", "mock/prod-stub.ts"],
    ["mock/Panel.tsx", "mock/prod-stub-panel.tsx"],
    ["mock/persist.ts", "mock/prod-stub-persist.ts"],
    ["mock/scenarios.ts", "mock/prod-stub-scenarios.ts"],
  ];
  return {
    name: "pos-strip-mock-prod",
    enforce: "pre",
    resolveId(source, importer) {
      if (!importer) return null;
      const normalized = source.replace(/\\/g, "/");
      for (const [suffix, stub] of remap) {
        if (normalized.endsWith(suffix) || normalized.includes(`/${suffix}`)) {
          return path.resolve(rootDir, "src/api", stub);
        }
      }
      return null;
    },
  };
}

function posBuildLabel(): string {
  const pkg = JSON.parse(
    readFileSync(new URL("./package.json", import.meta.url), "utf8"),
  ) as { version?: string };
  const version = pkg.version ?? "0.0.0";
  try {
    const short = execSync("git rev-parse --short HEAD", {
      encoding: "utf8",
    }).trim();
    if (short) return `pos-${version}+${short}`;
  } catch {
    /* không trong git hoặc chưa có commit */
  }
  return `pos-${version}`;
}

// https://vite.dev/config/
export default defineConfig({
  base: "./",
  plugins: [stripMockForProdBuild(), tailwindcss(), react()],
  define: {
    "import.meta.env.VITE_POS_BUILD": JSON.stringify(posBuildLabel()),
  },
  build: {
    target: "safari16",
  },
  server: {
    host: true,
    port: 5173,
  },
  test: {
    passWithNoTests: true,
    include: ["tests/**/*.test.ts"],
  },
});