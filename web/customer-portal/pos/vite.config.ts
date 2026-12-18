import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";
import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const prodApi =
  process.env.VITE_POS_API && String(process.env.VITE_POS_API).trim() !== "";

/** With VITE_POS_API: swap mock for stub, no test QR strings. */
function stripMockForProdBuild(): Plugin {
  if (!prodApi) return { name: "pos-mock-dev" };
  const remap: Array<[suffix: string, stub: string]> = [
    ["mock/pos-mock.ts", "mock/prod-stub.ts"],
    ["mock/Panel.svelte", "mock/prod-stub-panel.svelte"],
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
    /* not in git or no commits yet */
  }
  return `pos-${version}`;
}

export default defineConfig({
  plugins: [
    stripMockForProdBuild(),
    tailwindcss(),
    sveltekit({
      adapter: adapter({
        pages: "build",
        assets: "build",
        strict: true,
      }),
      paths: {
        relative: true,
      },
      compilerOptions: {
        runes: true,
      },
    }),
  ],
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
  preview: {
    host: true,
    port: 4173,
  },
  test: {
    passWithNoTests: true,
    include: ["tests/**/*.test.ts"],
  },
});