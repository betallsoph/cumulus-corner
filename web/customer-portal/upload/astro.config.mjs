// @ts-check
import { defineConfig } from "astro/config";

// Static site; inline CSS in HTML for fastest first paint on 4G.
export default defineConfig({
  output: "static",
  build: {
    inlineStylesheets: "always",
  },
  devToolbar: { enabled: false },
});
