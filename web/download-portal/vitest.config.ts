import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => ({
  plugins: [
    await sveltekit({
      adapter: adapter({ pages: "dist", assets: "dist" }),
    }),
  ],
  define: {
    "import.meta.env.PUBLIC_DOWNLOAD_API": JSON.stringify(process.env.PUBLIC_DOWNLOAD_API ?? ""),
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
}));