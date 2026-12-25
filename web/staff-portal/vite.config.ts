import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";
import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const prodApi =
  process.env.VITE_STAFF_API && String(process.env.VITE_STAFF_API).trim() !== "";

function stripMockForProdBuild(): Plugin {
  if (!prodApi) return { name: "staff-mock-dev" };
  const remap: Array<[suffix: string, stub: string]> = [
    ["mock/staff-mock.ts", "mock/prod-stub.ts"],
    ["mock/print-mock.ts", "mock/prod-stub-print.ts"],
    ["mock/Panel.svelte", "mock/prod-stub-panel.svelte"],
    ["mock/scenarios.ts", "mock/prod-stub-scenarios.ts"],
    ["mock/seed.ts", "mock/prod-stub-seed.ts"],
    ["mock/MockBanner.svelte", "mock/prod-stub-mock-banner.svelte"],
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

export default defineConfig(async () => ({
  plugins: [
    stripMockForProdBuild(),
    tailwindcss(),
    ...(await sveltekit({
      preprocess: vitePreprocess(),
      compilerOptions: {
        runes: true,
      },
      adapter: adapter({
        pages: "build",
        assets: "build",
        strict: true,
      }),
      paths: {
        relative: true,
      },
    })),
  ],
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
  preview: {
    host: true,
  },
  test: {
    passWithNoTests: true,
    include: ["tests/**/*.test.ts"],
  },
}));