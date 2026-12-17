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
  process.env.VITE_STAFF_API && String(process.env.VITE_STAFF_API).trim() !== "";

function stripMockForProdBuild(): Plugin {
  if (!prodApi) return { name: "staff-mock-dev" };
  const remap: Array<[suffix: string, stub: string]> = [
    ["mock/server.ts", "mock/prod-stub.ts"],
    ["mock/Panel.tsx", "mock/prod-stub-panel.tsx"],
    ["mock/scenarios.ts", "mock/prod-stub-scenarios.ts"],
    ["mock/seed.ts", "mock/prod-stub-seed.ts"],
    ["mock/MockBanner.tsx", "mock/prod-stub-mock-banner.tsx"],
  ];
  const stubAbs = (stub: string) =>
    stub.startsWith("components/")
      ? path.resolve(rootDir, "src", stub)
      : path.resolve(rootDir, "src/api", stub);
  return {
    name: "staff-strip-mock-prod",
    enforce: "pre",
    resolveId(source, importer) {
      if (!importer) return null;
      const normalized = source.replace(/\\/g, "/");
      for (const [suffix, stub] of remap) {
        if (normalized.endsWith(suffix) || normalized.includes(`/${suffix}`)) {
          return stubAbs(stub);
        }
      }
      return null;
    },
  };
}

function staffBuildLabel(): string {
  const pkg = JSON.parse(
    readFileSync(new URL("./package.json", import.meta.url), "utf8"),
  ) as { version?: string };
  const version = pkg.version ?? "0.0.0";
  try {
    const short = execSync("git rev-parse --short HEAD", {
      encoding: "utf8",
    }).trim();
    if (short) return `staff-${version}+${short}`;
  } catch {
    /* not in git */
  }
  return `staff-${version}`;
}

export default defineConfig({
  base: "./",
  plugins: [stripMockForProdBuild(), tailwindcss(), react()],
  define: {
    "import.meta.env.VITE_STAFF_BUILD": JSON.stringify(staffBuildLabel()),
  },
  build: {
    target: "safari16",
  },
  server: {
    host: true,
    port: 5174,
  },
  test: {
    passWithNoTests: true,
    include: ["tests/**/*.test.ts"],
  },
});