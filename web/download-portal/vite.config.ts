import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import type { Plugin } from "vite";
import { defineConfig } from "vite";

/** Vite preview only serves prerendered paths; rewrite /s/* to the shell index. */
function previewDownloadShellFallback(): Plugin {
  return {
    name: "preview-download-shell-fallback",
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        const raw = req.url ?? "/";
        const pathname = raw.split("?")[0] ?? "/";
        if (pathname === "/s" || pathname.startsWith("/s/")) {
          const query = raw.includes("?") ? raw.slice(raw.indexOf("?")) : "";
          req.url = `/index.html${query}`;
        }
        next();
      });
    },
  };
}

export default defineConfig(async () => ({
  plugins: [
    previewDownloadShellFallback(),
    tailwindcss(),
    await sveltekit({
      adapter: adapter({
        pages: "dist",
        assets: "dist",
        strict: false,
        fallback: "index.html",
      }),
      prerender: {
        entries: ["/", "/s/__"],
      },
    }),
  ],
  server: {
    host: "127.0.0.1",
    port: 4322,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 4322,
    strictPort: true,
  },
}));