// Inline CSS and attach upload.js for static shells (dist + vite preview prerendered HTML).
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const uploadJs = join(root, "dist", "upload.js");
const previewClient = join(root, ".svelte-kit", "output", "client", "upload.js");
const targets = [
  { html: join(root, "dist", "index.html"), cssRoot: join(root, "dist") },
  {
    html: join(root, ".svelte-kit", "output", "prerendered", "pages", "index.html"),
    cssRoot: join(root, ".svelte-kit", "output", "client"),
    injectUploadOnly: true,
  },
];

async function finalizeTarget({ html: indexPath, cssRoot, injectUploadOnly = false }) {
  let html = await readFile(indexPath, "utf8");
  const linkRe = /<link[^>]+href=["']([^"']+\.css)["'][^>]*>/gi;
  const links = [...html.matchAll(linkRe)].filter((m) => m[0].includes("stylesheet"));

  if (!injectUploadOnly) {
    if (links.length === 0) {
      console.error(`inline-css: no stylesheet link in ${indexPath}`);
      process.exit(1);
    }
    for (const match of links) {
      const href = match[1].replace(/^\//, "").replace(/^\.\//, "");
      const cssPath = join(cssRoot, href);
      const css = await readFile(cssPath, "utf8");
      html = html.replace(match[0], `<style>${css}</style>`);
    }
  }

  const hasKitClient = html.includes("_app/immutable/entry/start");
  if (!hasKitClient && !html.includes('src="./upload.js"')) {
    html = html.replace("</body>", '    <script type="module" src="./upload.js"></script>\n  </body>');
  }

  await writeFile(indexPath, html);
  const label = indexPath.startsWith(root) ? indexPath.slice(root.length + 1) : indexPath;
  console.log(`finalized ${label}` + (injectUploadOnly ? " (upload.js for preview)" : ""));
}

await copyFile(uploadJs, previewClient);
console.log("copied dist/upload.js → .svelte-kit/output/client/upload.js");

for (const target of targets) {
  await finalizeTarget(target);
}