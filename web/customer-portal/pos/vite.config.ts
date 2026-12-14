import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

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
  plugins: [react()],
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