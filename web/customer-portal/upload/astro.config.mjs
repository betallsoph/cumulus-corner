// @ts-check
import { defineConfig } from "astro/config";

// Trang tĩnh, nhúng thẳng CSS vào HTML để mở nhanh nhất trên 4G.
export default defineConfig({
  output: "static",
  build: {
    inlineStylesheets: "always",
  },
  devToolbar: { enabled: false },
});
