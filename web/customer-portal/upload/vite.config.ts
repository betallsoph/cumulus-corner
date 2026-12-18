import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig(async () => ({
  plugins: [
    await sveltekit({
      adapter: adapter({
        pages: "dist",
        assets: "dist",
        strict: true,
      }),
      prerender: {
        entries: ["/"],
      },
    }),
  ],
  server: {
    host: "127.0.0.1",
    port: 4321,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 4321,
    strictPort: true,
  },
}));